import { useRef, useState } from "react";

import {
    Music2,
    Volume2,
    VolumeX,
    Trash2,
    AudioLines,
} from "lucide-react";

import { formatTime } from "../utils/timeline";

export default function AudioTimeline({
    options = {},
    assets = [],
    duration = 0,
    position = 0,
    change,
    seek,
}) {
    const tracks = options.audio_tracks || [];
    const drag = useRef(null);
    const [draft, setDraft] = useState(null);

    const speed = options.speed || 1;

    const intro = options.intro?.enabled
        ? Number(options.intro.duration || 0)
        : 0;

    const outro = options.outro?.enabled
        ? Number(options.outro.duration || 0)
        : 0;

    const total = duration / speed + intro + outro;

    const outputPosition = position / speed + intro;

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function update(index, patch) {
        change({
            audio_tracks: tracks.map((track, i) =>
                i === index
                    ? { ...track, ...patch }
                    : track
            ),
        });
    }

    function remove(index) {
        change({
            audio_tracks: tracks.filter(
                (_, i) => i !== index
            ),
        });
    }

    function startDrag(event, index, track) {
        event.stopPropagation();

        const width = event.currentTarget
            .parentElement
            .getBoundingClientRect().width;

        if (!width || !total) return;

        drag.current = {
            index,
            x: event.clientX,
            offset: Number(track.offset || 0),
            width,
        };

        event.currentTarget.setPointerCapture(
            event.pointerId
        );
    }

    function dragOffset(event) {
        const item = drag.current;

        if (!item) return null;

        return clamp(
            item.offset +
                (event.clientX - item.x)
                / item.width * total,
            0,
            Math.max(0, total - 0.1)
        );
    }

    function moveDrag(event) {
        if (!drag.current) return;

        setDraft({
            index: drag.current.index,
            offset: dragOffset(event),
        });
    }

    function finishDrag(event) {
        const item = drag.current;

        if (!item) return;

        const offset = dragOffset(event);

        drag.current = null;
        setDraft(null);

        update(item.index, {
            offset: Number(offset.toFixed(2)),
        });
    }

    function cancelDrag() {
        drag.current = null;
        setDraft(null);
    }

    return (
        <section className="at-panel">

            <header className="at-header">
                <div>
                    <small>AB TECH MEDIA STUDIO</small>
                    <h3>Audio timeline</h3>
                </div>

                <AudioLines size={22}/>

                <span>{formatTime(total)}</span>
            </header>

            <div className="at-original">

                <Volume2 size={17}/>

                <strong>Original video audio</strong>

                <input
                    type="range"
                    aria-label="Original audio volume"
                    min="0"
                    max="2"
                    step="0.05"
                    value={options.original_volume ?? 1}
                    onChange={event => change({
                        original_volume:
                            Number(event.target.value)
                    })}
                />

                <span>
                    {Math.round(
                        (options.original_volume ?? 1) * 100
                    )}%
                </span>

                <button
                    type="button"
                    title="Mute or restore original audio"
                    onClick={() => change({
                        original_volume:
                            options.original_volume === 0
                                ? 1
                                : 0
                    })}
                >
                    {options.original_volume === 0
                        ? <VolumeX size={16}/>
                        : <Volume2 size={16}/>}
                </button>

            </div>

            {!tracks.length && (
                <div className="at-empty">
                    <Music2 size={28}/>

                    <strong>No additional audio tracks</strong>

                    <span>
                        Open Audio Mixer to add background
                        music or record a voiceover.
                    </span>
                </div>
            )}

            {tracks.map((track, index) => {

                const asset = assets.find(
                    item => item.id === track.asset_id
                );

                const offset = draft?.index === index
                    ? draft.offset
                    : Number(track.offset || 0);

                const available = Math.max(
                    0,
                    total - offset
                );

                const length = track.loop
                    ? available
                    : Math.min(
                        available,
                        Number(asset?.duration || 0)
                    );

                return (
                    <article
                        className="at-card"
                        key={`${track.asset_id}-${index}`}
                    >

                        <div className="at-track-header">

                            <Music2 size={16}/>

                            <strong>
                                {asset?.title || "Audio track"}
                            </strong>

                            <span>{formatTime(offset)}</span>

                            <button
                                type="button"
                                title="Mute or restore audio"
                                onClick={() => update(index, {
                                    volume:
                                        track.volume === 0
                                            ? 0.3
                                            : 0
                                })}
                            >
                                {track.volume === 0
                                    ? <VolumeX size={16}/>
                                    : <Volume2 size={16}/>}
                            </button>

                            <button
                                type="button"
                                title="Remove audio track"
                                onClick={() => remove(index)}
                            >
                                <Trash2 size={15}/>
                            </button>

                        </div>

                        <div
                            className="at-track"
                            onClick={event => {

                                const rect =
                                    event.currentTarget
                                        .getBoundingClientRect();

                                const time =
                                    (event.clientX - rect.left)
                                    / rect.width * total;

                                seek(clamp(
                                    (time - intro) * speed,
                                    0,
                                    duration
                                ));
                            }}
                        >

                            <div
                                className="at-block"
                                style={{
                                    left: `${
                                        total
                                            ? offset / total * 100
                                            : 0
                                    }%`,

                                    width: `${
                                        total
                                            ? length / total * 100
                                            : 0
                                    }%`,

                                    opacity:
                                        track.volume === 0
                                            ? 0.4
                                            : 1,
                                }}
                                onPointerDown={event =>
                                    startDrag(event,index,track)
                                }
                                onPointerMove={moveDrag}
                                onPointerUp={finishDrag}
                                onPointerCancel={cancelDrag}
                                onClick={event =>
                                    event.stopPropagation()
                                }
                            >
                                <Music2 size={14}/>

                                {track.loop
                                    ? "Looped audio"
                                    : asset?.title || "Audio clip"}
                            </div>

                            <div
                                className="at-playhead"
                                style={{
                                    left: `${
                                        total
                                            ? clamp(
                                                outputPosition
                                                / total * 100,
                                                0,
                                                100
                                            )
                                            : 0
                                    }%`,
                                }}
                            />

                        </div>

                        <div className="at-settings">

                            <label>
                                Volume

                                <input
                                    type="range"
                                    min="0"
                                    max="2"
                                    step="0.05"
                                    value={track.volume ?? 0.3}
                                    onChange={event =>
                                        update(index, {
                                            volume: Number(
                                                event.target.value
                                            )
                                        })
                                    }
                                />

                                <span>
                                    {Math.round(
                                        (track.volume ?? 0.3)*100
                                    )}%
                                </span>
                            </label>

                            <label>
                                Start position (s)

                                <input
                                    type="number"
                                    min="0"
                                    step="0.1"
                                    max={Math.max(0,total-0.1)}
                                    value={offset}
                                    onChange={event =>
                                        update(index, {
                                            offset: clamp(
                                                Number(
                                                    event.target.value
                                                ),
                                                0,
                                                Math.max(0,total-0.1)
                                            )
                                        })
                                    }
                                />
                            </label>

                            {["fade_in", "fade_out"].map(key => (
                                <label key={key}>

                                    {key === "fade_in"
                                        ? "Fade in (s)"
                                        : "Fade out (s)"}

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        max={Math.min(30,length)}
                                        value={track[key] || 0}
                                        onChange={event => {

                                            const other =
                                                key === "fade_in"
                                                    ? "fade_out"
                                                    : "fade_in";

                                            update(index, {
                                                [key]: clamp(
                                                    Number(
                                                        event.target.value
                                                    ),
                                                    0,
                                                    Math.max(
                                                        0,
                                                        Math.min(
                                                            30,
                                                            length -
                                                            (track[other] || 0)
                                                        )
                                                    )
                                                )
                                            });
                                        }}
                                    />

                                </label>
                            ))}

                            <label>
                                <input
                                    type="checkbox"
                                    checked={!!track.loop}
                                    onChange={event =>
                                        update(index, {
                                            loop: event.target.checked
                                        })
                                    }
                                />

                                Loop audio
                            </label>

                        </div>

                    </article>
                );
            })}

        </section>
    );
}
