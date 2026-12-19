import { useEffect, useRef, useState } from "react";
import { editorAPI } from "../services/api";

export default function useAudioPreview({
    tracks = [],
    position = 0,
    playing = false,
    duration = 0,
    speed = 1,
    introDuration = 0,
}) {
    const players = useRef(new Map());
    const latest = useRef({});
    const previous = useRef(null);
    const [audioError, setAudioError] = useState("");

    latest.current = {
        tracks,
        position,
        playing,
        duration,
        speed,
        introDuration,
    };

    function synchronize(force = false) {
        const state = latest.current;

        const outputPosition =
            state.position / (state.speed || 1)
            + state.introDuration;

        for (const item of players.current.values()) {
            const track = state.tracks[item.index];
            const audio = item.audio;

            if (
                !track ||
                !Number.isFinite(audio.duration) ||
                audio.duration <= 0
            ) {
                continue;
            }

            const elapsed =
                outputPosition - Number(track.offset || 0);

            const sourceStart =
                Number(track.source_start || 0);

            const available = Math.max(
                0,
                state.duration / (state.speed || 1)
                + state.introDuration
                - Number(track.offset || 0)
            );

            let length = track.loop
                ? available
                : Math.min(
                    available,
                    audio.duration - sourceStart
                );

            if (track.play_duration != null) {
                length = Math.min(
                    length,
                    Number(track.play_duration)
                );
            }

            if (elapsed < 0 || elapsed >= length) {
                audio.pause();
                item.active = false;
                continue;
            }

            const sourcePosition = sourceStart + elapsed;

            const target = track.loop
                ? sourcePosition % audio.duration
                : sourcePosition;

            const drift = target - audio.currentTime;

            const absoluteDrift = track.loop
                ? Math.min(
                    Math.abs(drift),
                    Math.abs(Math.abs(drift) - audio.duration)
                )
                : Math.abs(drift);

            // Seek only on deliberate repositioning,
            // initial playback or substantial drift.
            if (
                !audio.seeking &&
                (
                    force ||
                    !item.active ||
                    absoluteDrift > 1.5
                )
            ) {
                audio.currentTime = Math.max(
                    0,
                    Math.min(target, audio.duration - 0.001)
                );
            }

            item.active = true;

            const envelope =
                track.envelope_duration ??
                sourceStart + length;

            let gain = Number(track.volume ?? 0.3);

            if (track.fade_in > 0) {
                gain *= Math.min(
                    1,
                    sourcePosition / track.fade_in
                );
            }

            if (track.fade_out > 0) {
                gain *= Math.max(
                    0,
                    Math.min(
                        1,
                        (envelope - sourcePosition)
                        / track.fade_out
                    )
                );
            }

            audio.volume = Math.max(0, Math.min(1, gain));
            audio.loop = Boolean(track.loop);
            audio.muted = Boolean(track.mute);
            audio.playbackRate = 1;

            if (!state.playing) {
                audio.pause();
                continue;
            }

            if (
                audio.paused &&
                !audio.seeking &&
                !item.pending &&
                audio.readyState >= 2
            ) {
                item.pending = true;

                audio.play()
                    .catch(error => {
                        if (error.name !== "AbortError") {
                            setAudioError(
                                "Audio playback unavailable: "
                                + error.message
                            );
                        }
                    })
                    .finally(() => {
                        item.pending = false;

                        if (!latest.current.playing) {
                            audio.pause();
                        }
                    });
            }
        }
    }

    const identity = tracks.map(
        (track, index) => `${index}:${track.asset_id}`
    ).join("|");

    useEffect(() => {
        let active = true;

        setAudioError("");

        async function loadTracks() {
            await Promise.all(
                latest.current.tracks.map(
                    async (track, index) => {
                        try {
                            const response =
                                await editorAPI.streamTicket(
                                    track.asset_id
                                );

                            if (!active) return;

                            const audio = new Audio();

                            audio.preload = "auto";

                            const item = {
                                audio,
                                index,
                                active: false,
                                pending: false,
                            };

                            players.current.set(index, item);

                            audio.addEventListener(
                                "loadedmetadata",
                                () => synchronize(false)
                            );

                            audio.addEventListener(
                                "canplay",
                                () => synchronize(false)
                            );

                            audio.addEventListener(
                                "seeked",
                                () => synchronize(false)
                            );

                            audio.addEventListener(
                                "error",
                                () => {
                                    if (active) {
                                        setAudioError(
                                            "Unable to load audio stream."
                                        );
                                    }
                                }
                            );

                            audio.src = response.data.url;
                            audio.load();

                        } catch {
                            if (active) {
                                setAudioError(
                                    "Unable to load audio recording."
                                );
                            }
                        }
                    }
                )
            );
        }

        loadTracks();

        return () => {
            active = false;

            for (const item of players.current.values()) {
                item.audio.pause();
                item.audio.removeAttribute("src");
                item.audio.load();
            }

            players.current.clear();
        };

    }, [identity]);

    useEffect(() => {
        const now = performance.now();
        const old = previous.current;

        const expectedMovement = old?.playing
            ? (now - old.time) / 1000 * (speed || 1)
            : 0;

        const jumped = old
            ? Math.abs(
                position - old.position - expectedMovement
            ) > 1
            : true;

        const started = playing && !old?.playing;

        previous.current = {
            position,
            playing,
            time: now,
        };

        synchronize(jumped || started);

    }, [
        tracks,
        position,
        playing,
        duration,
        speed,
        introDuration,
    ]);

    useEffect(() => {
        const timer = setInterval(
            () => synchronize(false),
            500
        );

        return () => clearInterval(timer);
    }, []);

    return { audioError };
}
