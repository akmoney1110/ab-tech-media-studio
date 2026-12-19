import { useEffect, useRef, useState } from "react";

import {
    Plus, Trash2, ArrowUp, ArrowDown,
    Scissors, Mic, Square, Music, Film
} from "lucide-react";

import { uploadStudioAudio } from "../services/api";

export default function ProductionTools({
    options,
    change,
    assets = [],
    asset,
    refresh,
    currentTime,
}) {

    const clips = options.clips || [];
    const tracks = options.audio_tracks || [];

    const [selectedVideo, setSelectedVideo] = useState("");
    const [selectedAudio, setSelectedAudio] = useState("");
    const [cutStart, setCutStart] = useState(0);
    const [cutEnd, setCutEnd] = useState(0);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [recording, setRecording] = useState(false);

    const recorder = useRef(null);
    const microphone = useRef(null);
    const timer = useRef(null);
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;
            clearTimeout(timer.current);

            if (recorder.current?.state === "recording") {
                recorder.current.stop();
            }

            microphone.current?.getTracks()
                .forEach(track => track.stop());
        };
    }, []);

    const videos = assets.filter(
        a => a.asset_type === "video"
    );

    const audio = assets.filter(
        a => a.asset_type === "audio"
    );

    function sourceClip(video, start = 0, end = video.duration) {
        return {
            asset_id: video.id,
            start,
            end,
            speed: 1,
            volume: 1,
            mute: false,
        };
    }

    function initializeSequence() {
        if (!asset) return;

        change({
            clips: [
                sourceClip(
                    asset,
                    options.start,
                    options.end
                )
            ],
        });
    }

    function addClip() {

        const video = videos.find(
            a => a.id === selectedVideo
        );

        if (!video || clips.length >= 30) return;

        const base = clips.length
            ? clips
            : [sourceClip(asset, options.start, options.end)];

        change({
            clips: [...base, sourceClip(video)]
        });
    }

    function move(index, direction) {

        const next = [...clips];
        const target = index + direction;

        if (target < 0 || target >= next.length) return;

        [next[index], next[target]] =
            [next[target], next[index]];

        change({clips: next});
    }

    function updateClip(index, patch) {

        change({
            clips: clips.map((clip, i) =>
                i === index ? {...clip, ...patch} : clip
            )
        });
    }

    function split() {

        if (!asset || clips.length) return;

        const point = Number(currentTime?.() || 0);

        if (
            point <= options.start ||
            point >= options.end
        ) {
            setError("Move the video playhead inside the selected range.");
            return;
        }

        change({
            clips: [
                sourceClip(asset, options.start, point),
                sourceClip(asset, point, options.end),
            ]
        });

        setError("");
    }

    function cut() {

        if (!asset || clips.length) return;

        if (
            cutStart < options.start ||
            cutEnd > options.end ||
            cutEnd <= cutStart
        ) {
            setError("Select a valid section to remove.");
            return;
        }

        const next = [];

        if (cutStart > options.start) {
            next.push(
                sourceClip(asset, options.start, cutStart)
            );
        }

        if (cutEnd < options.end) {
            next.push(
                sourceClip(asset, cutEnd, options.end)
            );
        }

        if (!next.length) {
            setError("Cannot remove the entire video.");
            return;
        }

        change({clips: next});
        setError("");
    }

    function addTrack(id, voiceover = false) {

        if (tracks.length >= 5) {
            setError("Maximum five additional audio tracks.");
            return;
        }

        change({
            audio_tracks: [
                ...tracks,
                {
                    asset_id: id,
                    volume: voiceover ? 1 : 0.25,
                    offset: 0,
                    fade_in: 0,
                    fade_out: 0,
                    loop: !voiceover,
                }
            ]
        });
    }

    function updateTrack(index, patch) {

        change({
            audio_tracks: tracks.map((track, i) =>
                i === index ? {...track, ...patch} : track
            )
        });
    }

    async function upload(file, voiceover = false) {

        if (!file) return;

        setBusy(true);
        setError("");

        try {

            const response = await uploadStudioAudio(file);

            if (!mounted.current) return;

            addTrack(response.data.id, voiceover);

            await refresh?.();

        } catch (e) {

            if (mounted.current) {
                setError(
                    e.response?.data?.detail ||
                    "Audio upload failed."
                );
            }

        } finally {

            if (mounted.current) setBusy(false);
        }
    }

    async function record() {

        if (!navigator.mediaDevices?.getUserMedia ||
            !window.MediaRecorder) {
            setError("Recording is unavailable in this browser.");
            return;
        }

        if (tracks.length >= 5) {
            setError("Maximum five additional audio tracks.");
            return;
        }

        try {

            const stream =
                await navigator.mediaDevices.getUserMedia({
                    audio: true,
                });

            microphone.current = stream;

            const mediaRecorder = new MediaRecorder(stream);
            const chunks = [];

            recorder.current = mediaRecorder;

            mediaRecorder.ondataavailable = event => {
                if (event.data.size) chunks.push(event.data);
            };

            mediaRecorder.onstop = async () => {

                clearTimeout(timer.current);

                stream.getTracks()
                    .forEach(track => track.stop());

                if (!mounted.current) return;

                setRecording(false);

                const mime =
                    mediaRecorder.mimeType || "audio/webm";

                const extension = mime.includes("mp4")
                    ? "m4a"
                    : mime.includes("ogg")
                    ? "ogg"
                    : "webm";

                const file = new File(
                    chunks,
                    `Voiceover-${Date.now()}.${extension}`,
                    {type: mime}
                );

                await upload(file, true);
            };

            mediaRecorder.start(1000);

            setRecording(true);

            // Limit individual browser recordings to 10 minutes.
            timer.current = setTimeout(() => {
                if (mediaRecorder.state === "recording") {
                    mediaRecorder.stop();
                }
            }, 600000);

        } catch {

            microphone.current?.getTracks()
                .forEach(track => track.stop());

            setError("Microphone access could not be started.");
        }
    }

    function stopRecording() {

        if (recorder.current?.state === "recording") {
            recorder.current.stop();
        }
    }

    const sequenceDuration = clips.reduce(
        (sum, clip) =>
            sum + (clip.end - clip.start) / clip.speed,
        0
    );

    return (
        <div className="pe-creative">

            <h3>Audio production</h3>

            {error && <div className="pe-error">{error}</div>}

            <fieldset disabled={busy || recording}>

                <div className="pe-creative-card">

                    <strong>Audio mixer</strong>

                    <label>
                        Original audio:
                        {Math.round((options.original_volume ?? 1)*100)}%

                        <input
                            type="range"
                            min="0"
                            max="2"
                            step="0.01"
                            value={options.original_volume ?? 1}
                            onChange={e => change({
                                original_volume:Number(e.target.value)
                            })}
                        />
                    </label>

                    <button onClick={() => change({
                        original_volume:0
                    })}>
                        Replace original audio
                    </button>

                    <select
                        value={selectedAudio}
                        onChange={e =>
                            setSelectedAudio(e.target.value)
                        }
                    >
                        <option value="">Select audio from library</option>

                        {audio.map(item => (
                            <option key={item.id} value={item.id}>
                                {item.title}
                            </option>
                        ))}
                    </select>

                    <button
                        disabled={!selectedAudio || tracks.length >= 5}
                        onClick={() => addTrack(selectedAudio)}
                    >
                        <Music size={16}/> Add audio
                    </button>

                    <label className="pe-upload-graphic">

                        Upload music or narration

                        <input
                            type="file"
                            accept="audio/*,.m4a,.webm,.ogg"
                            disabled={tracks.length >= 5}
                            onChange={e => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                upload(file);
                            }}
                        />
                    </label>

                    {tracks.map((track,index) => (

                        <div
                            className="pe-creative-card"
                            key={index}
                        >

                            <strong>
                                {audio.find(
                                    a => a.id === track.asset_id
                                )?.title || `Audio track ${index+1}`}
                            </strong>

                            <label>
                                Volume: {Math.round(track.volume*100)}%

                                <input
                                    type="range"
                                    min="0"
                                    max="2"
                                    step="0.01"
                                    value={track.volume}
                                    onChange={e => updateTrack(
                                        index,
                                        {volume:Number(e.target.value)}
                                    )}
                                />
                            </label>

                            {[
                                ["offset","Start at"],
                                ["fade_in","Fade in"],
                                ["fade_out","Fade out"],
                            ].map(([key,label]) => (

                                <label key={key}>

                                    {label} (seconds)

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        value={track[key]}
                                        onChange={e => updateTrack(
                                            index,
                                            {[key]:Number(e.target.value)}
                                        )}
                                    />

                                </label>
                            ))}

                            <label>
                                <input
                                    type="checkbox"
                                    checked={track.loop}
                                    onChange={e => updateTrack(
                                        index,
                                        {loop:e.target.checked}
                                    )}
                                />
                                Loop audio
                            </label>

                            <button onClick={() => change({
                                audio_tracks:tracks.filter(
                                    (_,i) => i !== index
                                )
                            })}>
                                <Trash2 size={15}/> Remove audio
                            </button>

                        </div>
                    ))}

                </div>

            </fieldset>

            <div className="pe-creative-card">

                <strong>Voiceover recording</strong>

                {recording ? (

                    <button
                        className="pe-recording"
                        onClick={stopRecording}
                    >
                        <Square size={16}/>
                        Stop recording
                    </button>

                ) : (

                    <button
                        disabled={busy || tracks.length >= 5}
                        onClick={record}
                    >
                        <Mic size={16}/>
                        Record voiceover
                    </button>

                )}

                <span className="pe-note">
                    {recording
                        ? "Recording microphone audio..."
                        : busy
                        ? "Processing audio..."
                        : "Record narration using your microphone."}
                </span>

            </div>

            <p className="pe-note">
                Clip sequencing and audio mixing are applied
                during the final export.
            </p>

        </div>
    );
}
