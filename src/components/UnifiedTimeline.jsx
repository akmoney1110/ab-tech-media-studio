import { useRef, useState } from "react";
import { Blend } from "lucide-react";

// TRANSITION_SLOTS_V2

const transitionNames = {
    "none": "Direct cut",
    "fade-black": "Fade to black",
    "fade-white": "Fade to white",
    "blur": "Soft blur",
    "dark-dissolve": "Navy fade",
    "cinematic-dissolve": "Cinematic dissolve",
    "slow-dissolve": "Slow dissolve",
    "film-fade": "Film fade",
    "soft-flash": "Soft flash",
    "focus-shift": "Focus shift",
    "push-left": "Push left",
    "push-right": "Push right",
    "push-up": "Push up",
    "push-down": "Push down",
    "smooth-left": "Smooth left",
    "smooth-right": "Smooth right",
    "smooth-up": "Smooth up",
    "smooth-down": "Smooth down",
    "cinematic-zoom": "Cinematic zoom",
    "cover-left": "Cover left",
    "cover-right": "Cover right",
    "reveal-left": "Reveal left",
    "reveal-right": "Reveal right",
    "diagonal-sweep": "Diagonal sweep",
    "circular-reveal": "Circular reveal",
    "horizontal-opening": "Horizontal opening",
    "vertical-opening": "Vertical opening"
};

import {
    Scissors, Copy, Trash2, Plus,
    ArrowLeft, ArrowRight, ZoomIn, ZoomOut
} from "lucide-react";

import {
    createClip,
    timelineLayout,
    timelineDuration,
    splitClip,
    duplicateClip,
    deleteClip,
    moveClip,
    removeRange,
    formatTime,
    MIN_CLIP_DURATION,
    MAX_CLIPS,
} from "../utils/timeline";

import "./UnifiedTimeline.css";

export default function UnifiedTimeline({
    clips,
    assets,
    change,
    position,
    seek,
    selected,
    select,
}) {
    const [zoom, setZoom] = useState(1);
    const [addId, setAddId] = useState("");
    const [cutStart, setCutStart] = useState(0);
    const [cutEnd, setCutEnd] = useState(0);
    const [draft, setDraft] = useState(null);
    const [message, setMessage] = useState("");

    const trackRef = useRef(null);
    const dragRef = useRef(null);

    const visible = draft || clips;
    const total = timelineDuration(visible);
    const layout = timelineLayout(visible);

    const current = clips.find(
        clip => clip.id === selected
    );

    const videos = assets.filter(
        asset => asset.asset_type === "video"
    );

    function commit(next) {
        if (next === clips) return;

        change({clips: next});

        if (!next.some(clip => clip.id === selected)) {
            select(next[0]?.id || "");
        }

        seek(Math.min(position, timelineDuration(next)));
    }

    function addVideo() {
        const asset = videos.find(a => a.id === addId);

        if (!asset || clips.length >= MAX_CLIPS) return;

        const clip = createClip(asset);

        commit([...clips, clip]);
        select(clip.id);
        setAddId("");
    }

    function split() {
        const next = splitClip(clips, position);

        if (next === clips) {
            setMessage("Move the playhead inside a clip.");
            return;
        }

        setMessage("");
        commit(next);
    }

    function reorder(direction) {
        const index = clips.findIndex(
            clip => clip.id === selected
        );

        const target = clips[index + direction];

        if (target && current) {
            commit(moveClip(
                clips,
                current.id,
                target.id
            ));
        }
    }

    function startTrim(event, clip, edge) {
        event.stopPropagation();
        event.preventDefault();

        const width =
            trackRef.current.getBoundingClientRect().width;

        dragRef.current = {
            id: clip.id,
            edge,
            x: event.clientX,
            width,
            total,
            original: clips,
        };

        event.currentTarget.setPointerCapture(
            event.pointerId
        );

        select(clip.id);
    }

    function dragTrim(event) {
        const drag = dragRef.current;

        if (!drag) return;

        const delta =
            (event.clientX - drag.x) /
            drag.width * drag.total;

        const next = drag.original.map(clip => {
            if (clip.id !== drag.id) return clip;

            const asset = assets.find(
                a => a.id === clip.asset_id
            );

            if (!asset) return clip;

            const sourceDelta = delta * clip.speed;

            if (drag.edge === "start") {
                return {
                    ...clip,
                    start: Math.max(
                        0,
                        Math.min(
                            clip.end - MIN_CLIP_DURATION,
                            clip.start + sourceDelta
                        )
                    ),
                };
            }

            return {
                ...clip,
                end: Math.min(
                    asset.duration,
                    Math.max(
                        clip.start + MIN_CLIP_DURATION,
                        clip.end + sourceDelta
                    )
                ),
            };
        });

        drag.latest = next;
        setDraft(next);
    }

    function finishTrim(event) {
        event.stopPropagation();

        const drag = dragRef.current;

        dragRef.current = null;
        setDraft(null);

        if (drag?.latest) {
            commit(drag.latest);
        }
    }

    function cancelTrim() {
        dragRef.current = null;
        setDraft(null);
    }

    function updateSelected(patch) {
        if (!current) return;

        commit(clips.map(clip =>
            clip.id === selected
                ? {...clip, ...patch}
                : clip
        ));
    }

    function cut() {
        const next = removeRange(
            clips,
            cutStart,
            cutEnd
        );

        if (next === clips) {
            setMessage(
                "Select a valid section without removing the entire sequence."
            );
            return;
        }

        setMessage("");
        commit(next);
    }

    return (
        <section className="ut">

            <header className="ut-header">
                <div>
                    <small>EDITING WORKSPACE</small>
                    <h3>Video timeline</h3>
                </div>

                <strong>
                    {formatTime(position)} / {formatTime(total)}
                </strong>
            </header>

            <div className="ut-toolbar">

                <button onClick={split}>
                    <Scissors size={15}/> Split
                </button>

                <button
                    disabled={!current || clips.length >= MAX_CLIPS}
                    onClick={() => commit(
                        duplicateClip(clips, selected)
                    )}
                >
                    <Copy size={15}/> Duplicate
                </button>

                <button
                    disabled={!current || clips.length <= 1}
                    onClick={() => commit(
                        deleteClip(clips, selected)
                    )}
                >
                    <Trash2 size={15}/> Delete
                </button>

                <button
                    disabled={!current}
                    onClick={() => reorder(-1)}
                    aria-label="Move clip left"
                >
                    <ArrowLeft size={15}/>
                </button>

                <button
                    disabled={!current}
                    onClick={() => reorder(1)}
                    aria-label="Move clip right"
                >
                    <ArrowRight size={15}/>
                </button>

                <div className="ut-spacer"/>

                <button
                    onClick={() => setZoom(
                        value => Math.max(1, value - 0.5)
                    )}
                    aria-label="Zoom out"
                >
                    <ZoomOut size={16}/>
                </button>

                <button
                    onClick={() => setZoom(
                        value => Math.min(8, value + 0.5)
                    )}
                    aria-label="Zoom in"
                >
                    <ZoomIn size={16}/>
                </button>

            </div>

            <div className="ut-scroll">

                <div
                    className="ut-content"
                    style={{width: `${zoom * 100}%`}}
                >

                    <div
                        className="ut-ruler"
                        onPointerDown={event => {
                            const rect =
                                event.currentTarget.getBoundingClientRect();

                            seek(Math.max(0, Math.min(
                                total,
                                (event.clientX - rect.left)
                                / rect.width * total
                            )));
                        }}
                    >
                        {Array.from(
                            {length: 11},
                            (_, index) => (
                                <span key={index}>
                                    {formatTime(total * index / 10)}
                                </span>
                            )
                        )}
                    </div>

                    <div
                        className="ut-track"
                        ref={trackRef}
                    >

                        {layout.map((clip, index) => {

                            const asset = assets.find(
                                a => a.id === clip.asset_id
                            );

                            return (
                                <div
                                    key={clip.id}
                                    className={
                                        "ut-clip " +
                                        (selected === clip.id
                                            ? "selected"
                                            : "")
                                    }
                                    style={{
                                        width: `${
                                            total
                                                ? clip.duration / total * 100
                                                : 0
                                        }%`,
                                    }}
                                    draggable={!draft}
                                    onDragStart={event => {
                                        if (dragRef.current) {
                                            event.preventDefault();
                                            return;
                                        }

                                        event.dataTransfer.setData(
                                            "text/plain",
                                            clip.id
                                        );
                                    }}
                                    onDragOver={event =>
                                        event.preventDefault()
                                    }
                                    onDrop={event => {
                                        event.preventDefault();

                                        commit(moveClip(
                                            clips,
                                            event.dataTransfer.getData(
                                                "text/plain"
                                            ),
                                            clip.id
                                        ));
                                    }}
                                    onClick={() => {
                                        select(clip.id);
                                        seek(clip.timelineStart);
                                    }}
                                >

                                    {["start","end"].map(edge => (
                                        <div
                                            key={edge}
                                            className={`ut-handle ${edge}`}
                                            onPointerDown={event =>
                                                startTrim(event, clip, edge)
                                            }
                                            onPointerMove={dragTrim}
                                            onPointerUp={finishTrim}
                                            onPointerCancel={cancelTrim}
                                            onClick={event =>
                                                event.stopPropagation()
                                            }
                                        />
                                    ))}

                                    <span className="ut-clip-number">
                                        CLIP {index + 1}
                                    </span>

                                    <strong>
                                        {asset?.title || "Video"}
                                    </strong>

                                    <span>
                                        {formatTime(clip.duration)}
                                    </span>

                                </div>
                            );
                        })}

                        {layout.slice(0, -1).map(clip => {

                            const effect =
                                clip.transition || "none";

                            const enabled = effect !== "none";

                            const duration =
                                clip.transition_duration ?? 0.6;

                            return (
                                <button
                                    key={"transition-" + clip.id}
                                    type="button"
                                    className={
                                        "ut-transition-slot " +
                                        (enabled ? "enabled " : "") +
                                        (selected === clip.id
                                            ? "active" : "")
                                    }
                                    style={{
                                        left: `${
                                            clip.timelineEnd /
                                            total * 100
                                        }%`,
                                    }}
                                    title={
                                        transitionNames[effect] ||
                                        effect
                                    }
                                    onClick={event => {

                                        event.stopPropagation();

                                        select(clip.id);

                                        seek(Math.max(
                                            0,
                                            clip.timelineEnd -
                                            duration / 2
                                        ));

                                        requestAnimationFrame(() => {
                                            document.querySelector(
                                                ".tc-panel"
                                            )?.scrollIntoView({
                                                behavior: "smooth",
                                                block: "nearest",
                                            });
                                        });
                                    }}
                                >
                                    <Blend size={17}/>
                                    <small>
                                        {enabled
                                            ? duration.toFixed(1) + "s"
                                            : "+"}
                                    </small>
                                </button>
                            );
                        })}

                        {total > 0 && (
                            <div
                                className="ut-playhead"
                                style={{
                                    left: `${
                                        Math.min(position,total)
                                        / total * 100
                                    }%`
                                }}
                            />
                        )}

                    </div>

                </div>

            </div>

            <input
                className="ut-seek"
                type="range"
                min="0"
                max={Math.max(total, 0.01)}
                step="0.01"
                value={Math.min(position,total)}
                onChange={event =>
                    seek(Number(event.target.value))
                }
            />

            <div className="ut-add">

                <select
                    value={addId}
                    onChange={event =>
                        setAddId(event.target.value)
                    }
                >
                    <option value="">
                        Add video from Media Library
                    </option>

                    {videos.map(asset => (
                        <option key={asset.id} value={asset.id}>
                            {asset.title}
                        </option>
                    ))}
                </select>

                <button
                    disabled={!addId || clips.length >= MAX_CLIPS}
                    onClick={addVideo}
                >
                    <Plus size={16}/> Add clip
                </button>

            </div>

            {current && (
                <div className="ut-properties">

                    <label>
                        Clip speed: {current.speed}×
                        <input
                            type="range"
                            min="0.5"
                            max="2"
                            step="0.05"
                            value={current.speed}
                            onChange={event => updateSelected({
                                speed: Number(event.target.value)
                            })}
                        />
                    </label>

                    <label>
                        Clip volume: {Math.round(current.volume*100)}%
                        <input
                            type="range"
                            min="0"
                            max="2"
                            step="0.05"
                            value={current.volume}
                            onChange={event => updateSelected({
                                volume: Number(event.target.value)
                            })}
                        />
                    </label>

                    <label>
                        <input
                            type="checkbox"
                            checked={current.mute}
                            onChange={event => updateSelected({
                                mute: event.target.checked
                            })}
                        />
                        Mute selected clip
                    </label>

                </div>
            )}

            <div className="ut-cut">

                <label>
                    Remove from (seconds)
                    <input
                        type="number"
                        min="0"
                        max={total}
                        step="0.1"
                        value={cutStart}
                        onChange={event =>
                            setCutStart(Number(event.target.value))
                        }
                    />
                </label>

                <label>
                    Remove to (seconds)
                    <input
                        type="number"
                        min="0"
                        max={total}
                        step="0.1"
                        value={cutEnd}
                        onChange={event =>
                            setCutEnd(Number(event.target.value))
                        }
                    />
                </label>

                <button onClick={cut}>
                    <Scissors size={15}/> Remove section
                </button>

            </div>

            {message && (
                <p className="ut-message">{message}</p>
            )}

            <small className="ut-note">
                Drag clips to rearrange. Drag either gold edge to trim.
                Move the playhead and select Split to divide a clip.
            </small>

        </section>
    );
}
