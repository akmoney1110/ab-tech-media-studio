import "./ProfessionalCrop.css";
import TransitionControls from "./TransitionControls";
import GraphicsTimeline from "./GraphicsTimeline";
import SubtitleTimeline from "./SubtitleTimeline";
import SubtitleStudio from "./SubtitleStudio";
import SegmentManager from "./SegmentManager";
import AudioTimeline from "./AudioTimeline";
import UnifiedTimeline from "./UnifiedTimeline";
import SequencePlayer from "./SequencePlayer";

import {
    createClip,
    normalizeClips,
    timelineDuration,
} from "../utils/timeline";

import ProductionTools from "./ProductionTools";
import CreativeTools from "./CreativeTools";
import CreativePreview from "./CreativePreview";
import { useEffect, useRef, useState } from "react";
import { editorAPI } from "../services/api";
import {
    Undo2, Redo2, Save, Film, Download,
    RotateCw, Scissors, SlidersHorizontal,
    Volume2, Maximize, Crop
} from "lucide-react";

import "./ProfessionalEditor.css";

const defaults = (duration = 0) => ({
    start: 0,
    end: duration,
    speed: 1,
    volume: 1,
    brightness: 0,
    contrast: 1,
    saturation: 1,
    rotation: 0,
    flip_horizontal: false,
    flip_vertical: false,
    mute: false,
    blur: false,
    grayscale: false,
    aspect_ratio: "original",
    fade_in: 0,
    fade_out: 0,
    crop: null,
    clips: [],
    audio_tracks: [],
    original_volume: 1,

    overlays: [],
    intro: null,
    outro: null,
});

function Range({ label, value, min, max, step, change }) {
    return (
        <label className="pe-range">
            <span>
                {label}
                <strong>{Number(value).toFixed(2)}</strong>
            </span>
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={e => change(Number(e.target.value))}
            />
        </label>
    );
}

export default function ProfessionalEditor({
    assets = [],
    refresh,
    navigate,
}) {
    const videos = assets.filter(
        asset => asset.asset_type === "video"
    );

    const [assetId, setAssetId] = useState("");
    const asset = videos.find(a => a.id === assetId);

    const [options, setOptions] = useState(defaults());
    const [title, setTitle] = useState("Untitled Video");
    const [projectId, setProjectId] = useState("");
    const [projects, setProjects] = useState([]);
    const [tool, setTool] = useState("trim");
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);
    const [busy, setBusy] = useState(false);

    // AUTOSAVE_V1

    const [autoSave, setAutoSave] = useState(true);
    const [saveStatus, setSaveStatus] = useState("idle");
    const savedSignature = useRef("");
    const savingPromise = useRef(null);
    const projectGeneration = useRef(0);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const sequenceRef = useRef(null);

    const [timelinePosition, setTimelinePosition] = useState(0);
    const [selectedClipId, setSelectedClipId] = useState("");

    function seekTimeline(value) {
        setTimelinePosition(value);
        sequenceRef.current?.seek(value);
    }

    const sequenceLength = timelineDuration(
        options.clips || []
    );


    function change(patch) {
        setPast(previous =>
            [...previous.slice(-99), options]
        );
        setFuture([]);
        setOptions(previous => ({
            ...previous,
            ...patch,
        }));
    }

    function undo() {
        if (!past.length) return;
        setFuture(previous => [options, ...previous]);
        setOptions(past[past.length - 1]);
        setPast(previous => previous.slice(0, -1));
    }

    function redo() {
        if (!future.length) return;
        setPast(previous => [...previous, options]);
        setOptions(future[0]);
        setFuture(previous => previous.slice(1));
    }

    async function loadProjects() {
        const response = await editorAPI.projects();
        setProjects(response.data);
    }

    useEffect(() => {
        loadProjects().catch(() => {
            setError("Unable to load saved projects.");
        });
    }, []);

    function selectAsset(id) {

        projectGeneration.current++;
        savedSignature.current = "";
        setSaveStatus("idle");

        const selected = videos.find(a => a.id === id);

        setAssetId(id);
        setProjectId("");
        const clip = selected
            ? createClip(selected)
            : null;

        sequenceRef.current?.pause();

        setOptions({
            ...defaults(selected?.duration || 0),
            clips: clip ? [clip] : [],
        });

        setSelectedClipId(clip?.id || "");
        setTimelinePosition(0);
        setTitle(selected?.title || "Untitled Video");
        setPast([]);
        setFuture([]);
        setError("");
        setMessage("");
    }

    async function openProject(id) {

        projectGeneration.current++;
        savedSignature.current = "";
        setSaveStatus("idle");

        if (!id) return;

        setBusy(true);
        setError("");

        try {
            const response = await editorAPI.project(id);
            const project = response.data;
            const state = project.editor_state;

            const selected = videos.find(
                a => a.id === state?.asset_id
            );

            if (!selected || !state?.options) {
                throw new Error(
                    "Project has no available editing source."
                );
            }

            setProjectId(project.id);
            setAssetId(selected.id);
            setTitle(project.title);
            const restoredClips = normalizeClips(
                state.options.clips?.length
                    ? state.options.clips
                    : [
                        createClip(
                            selected,
                            state.options.start ?? 0,
                            state.options.end ?? selected.duration
                        )
                    ]
            );

            const missing = restoredClips.some(
                clip => !videos.some(
                    video => video.id === clip.asset_id
                )
            );

            if (missing) {
                throw new Error(
                    "A video used by this project is unavailable."
                );
            }

            sequenceRef.current?.pause();

            setOptions({
                ...defaults(selected.duration),
                ...state.options,
                clips: restoredClips,
            });

            setSelectedClipId(restoredClips[0]?.id || "");
            setTimelinePosition(0);
            setPast([]);
            setFuture([]);
            setMessage("Project opened.");

        } catch (e) {
            setError(e.message || "Unable to open project.");
        } finally {
            setBusy(false);
        }
    }

    async function saveProject() {

        if (!asset) {
            throw new Error("Select a video first.");
        }

        if (savingPromise.current) {
            await savingPromise.current;
        }

        const generation = projectGeneration.current;

        const data = {
            title: title.trim() || "Untitled Video",
            editor_state: {
                asset_id: asset.id,
                options,
            },
        };

        const signature = JSON.stringify(data);

        setSaveStatus("saving");

        const operation = (async () => {

            const response = projectId
                ? await editorAPI.saveProject(projectId,data)
                : await editorAPI.createProject(data);

            if (generation === projectGeneration.current) {

                setProjectId(response.data.id);
                savedSignature.current = signature;
                setSaveStatus("saved");
            }

            return response.data.id;

        })();

        savingPromise.current = operation;

        try {

            const id = await operation;

            loadProjects().catch(() => {});

            return id;

        } catch (error) {

            if (generation === projectGeneration.current) {
                setSaveStatus("error");
            }

            throw error;

        } finally {

            if (savingPromise.current === operation) {
                savingPromise.current = null;
            }
        }
    }

    useEffect(() => {

        if (!asset || !autoSave || busy) return;

        // The first save remains manual.
        // This avoids creating unwanted projects
        // merely by selecting a source video.

        if (!projectId) return;

        const signature = JSON.stringify({
            title: title.trim() || "Untitled Video",
            editor_state: {
                asset_id: asset.id,
                options,
            },
        });

        if (signature === savedSignature.current) return;

        setSaveStatus("dirty");

        const timer = setTimeout(() => {

            saveProject().catch(() => {
                setSaveStatus("error");
            });

        }, 2000);

        return () => clearTimeout(timer);

    }, [
        assetId,
        projectId,
        title,
        options,
        autoSave,
        busy,
    ]);

    useEffect(() => {

        function protect(event) {

            if (
                saveStatus === "dirty" ||
                saveStatus === "saving" ||
                saveStatus === "error"
            ) {
                event.preventDefault();
                event.returnValue = "";
            }
        }

        window.addEventListener(
            "beforeunload",
            protect
        );

        return () => window.removeEventListener(
            "beforeunload",
            protect
        );

    }, [saveStatus]);


    async function save() {
        setBusy(true);
        setError("");

        try {
            await saveProject();
            setMessage("Project saved successfully.");
        } catch (e) {
            setError(
                e.response?.data?.detail ||
                e.message ||
                "Unable to save project."
            );
        } finally {
            setBusy(false);
        }
    }

    async function render() {
        setBusy(true);
        setError("");

        try {
            const id = await saveProject();

            await editorAPI.render({
                asset_id: asset.id,
                project_id: id,
                title,
                options: Object.fromEntries(
                    Object.entries(options).filter(
                        ([key, value]) =>
                            !(
                                ["intro", "outro"].includes(key)
                                && value === null
                            )
                    )
                ),
            });

            setMessage(
                "Export queued. Open Export Centre to track it."
            );

            await refresh?.();

        } catch (e) {
            const detail = e.response?.data;

            setError(
                detail?.detail ||
                (detail ? JSON.stringify(detail) : e.message)
            );
        } finally {
            setBusy(false);
        }
    }

    const tools = [
        ["trim", "Timeline", Scissors],
        ["transform", "Transform", RotateCw],
        ["crop", "Crop", Crop],
        ["adjust", "Adjustments", SlidersHorizontal],
        ["audio", "Audio", Volume2],
        ["fade", "Fades", Film],
        ["production", "Audio Mixer", Volume2],

        ["creative", "Creative Canvas", Film],
        ["subtitles", "Subtitles", Film],

    ];

    const duration = asset?.duration || 0;

    return (
        <section className="pe">
            <header className="pe-heading">
                <div>
                    <small>CREATIVE WORKSPACE</small>
                    <h1>Video Editor</h1>
                    <p>Create. Refine. Export.</p>
                </div>

                <div className="pe-actions">
                    <button onClick={undo} disabled={!past.length}>
                        <Undo2 size={17}/> Undo
                    </button>

                    <button onClick={redo} disabled={!future.length}>
                        <Redo2 size={17}/> Redo
                    </button>

                    <button
                        onClick={save}
                        disabled={busy || !asset}
                    >
                        <Save size={17}/> Save
                    </button>

                    <button
                        className="pe-primary"
                        onClick={render}
                        disabled={busy || !asset}
                    >
                        <Download size={17}/> Export MP4
                    </button>
                </div>
            </header>

            {error && <div className="pe-error">{error}</div>}
            {message && <div className="pe-message">{message}</div>}

            <div className="pe-savebar">

                <label>
                    <input
                        type="checkbox"
                        checked={autoSave}
                        onChange={event =>
                            setAutoSave(event.target.checked)
                        }
                    />
                    Automatic saving
                </label>

                <span
                    className={`pe-save-status ${saveStatus}`}
                >
                    {!projectId
                        ? "Save project to enable autosave"
                        : saveStatus === "saving"
                            ? "Saving changes..."
                            : saveStatus === "saved"
                                ? "All changes saved"
                                : saveStatus === "dirty"
                                    ? "Unsaved changes"
                                    : saveStatus === "error"
                                        ? "Save failed - save manually"
                                        : "Project ready"}
                </span>

            </div>

            <div className="pe-projectbar">
                <label>
                    Source video
                    <select
                        value={assetId}
                        onChange={e => selectAsset(e.target.value)}
                        disabled={busy}
                    >
                        <option value="">Select from Media Library</option>
                        {videos.map(a => (
                            <option key={a.id} value={a.id}>
                                {a.title}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Project name
                    <input
                        value={title}
                        maxLength={255}
                        onChange={e => setTitle(e.target.value)}
                    />
                </label>

                <label>
                    Saved projects
                    <select
                        value={projectId}
                        onChange={e => openProject(e.target.value)}
                        disabled={busy}
                    >
                        <option value="">Open a project</option>
                        {projects.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.title}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <div className="pe-workspace">
                <div className="pe-preview">
                    <div className="pe-preview-header">
                        <span>SEQUENCE PREVIEW</span>
                        <span>
                            {options.clips?.length || 0} clips
                        </span>
                    </div>

                    <div className="pe-sequence-preview">
                        <SequencePlayer
                            key={assetId}
                            ref={sequenceRef}
                            clips={options.clips || []}
                            assets={assets}
                            position={timelinePosition}
                            onPosition={setTimelinePosition}
                            options={options}
                            creativeEditing={tool === "creative"}
                            change={change}
                        />
                    </div>

                    <div className="pe-preview-footer">
                        <span>{asset?.title || "No video selected"}</span>
                        <span>
                            {asset ? `${asset.width} × ${asset.height}` : ""}
                        </span>
                    </div>
                </div>

                <aside className="pe-inspector">
                    <div className="pe-tools">
                        {tools.map(([id, label, Icon]) => (
                            <button
                                key={id}
                                className={tool === id ? "active" : ""}
                                onClick={() => setTool(id)}
                            >
                                <Icon size={16}/>
                                {label}
                            </button>
                        ))}
                    </div>

                    <fieldset disabled={!asset || busy}>
                        {tool === "trim" && <>

                            <h3>Timeline editing</h3>

                            <p className="pe-note">
                                Select a clip and drag its gold edges
                                to trim the beginning or ending.
                            </p>

                            <p className="pe-note">
                                Move the playhead and click Split
                                to divide any clip.
                            </p>

                            <p className="pe-note">
                                Drag clips to rearrange their order.
                            </p>

                            <strong>
                                {options.clips?.length || 0} clips
                            </strong>

                            <p>
                                Duration: {sequenceLength.toFixed(2)}s
                            </p>

                        </>}

                        {tool === "transform" && <>
                            <h3>Transform video</h3>
                            <button onClick={() => change({
                                rotation: (options.rotation + 90) % 360
                            })}>
                                Rotate 90°
                            </button>

                            <label>
                                <input
                                    type="checkbox"
                                    checked={options.flip_horizontal}
                                    onChange={e => change({
                                        flip_horizontal: e.target.checked
                                    })}
                                />
                                Flip horizontally
                            </label>

                            <label>
                                <input
                                    type="checkbox"
                                    checked={options.flip_vertical}
                                    onChange={e => change({
                                        flip_vertical: e.target.checked
                                    })}
                                />
                                Flip vertically
                            </label>

                            <label>
                                Aspect ratio
                                <select
                                    value={options.aspect_ratio}
                                    onChange={e => change({
                                        aspect_ratio: e.target.value
                                    })}
                                >
                                    {["original","16:9","9:16","1:1","4:3"]
                                        .map(r => (
                                            <option key={r}>{r}</option>
                                        ))}
                                </select>
                            </label>
                        </>}


                        {/* PROFESSIONAL_CROP_CONTROLS_V1 */}

                        {tool === "crop" && (
                            <div className="professional-crop-panel">

                                <small>CROP STUDIO</small>
                                <h3>Reframe your video</h3>

                                <p>
                                    Remove unwanted areas and focus
                                    attention on your subject.
                                </p>

                                <label>
                                    <input
                                        type="checkbox"
                                        checked={!!options.crop}
                                        onChange={event => change({
                                            crop: event.target.checked
                                                ? {x:0.1,y:0.1,width:0.8,height:0.8}
                                                : null,
                                            aspect_ratio: "original"
                                        })}
                                    />
                                    Enable live cropping
                                </label>

                                <div className="crop-presets">
                                    {[
                                        ["Original", null],
                                        ["16:9", 16/9],
                                        ["9:16", 9/16],
                                        ["1:1", 1],
                                        ["4:3", 4/3],
                                        ["4:5", 4/5],
                                    ].map(([label, ratio]) => (
                                        <button
                                            type="button"
                                            key={label}
                                            onClick={() => {
                                                if (!ratio) {
                                                    change({
                                                        crop:null,
                                                        aspect_ratio:"original"
                                                    });
                                                    return;
                                                }

                                                const sourceRatio =
                                                    (asset.width || 1920) /
                                                    (asset.height || 1080);

                                                const width = Math.min(
                                                    1, ratio/sourceRatio
                                                );

                                                const height = Math.min(
                                                    1, sourceRatio/ratio
                                                );

                                                change({
                                                    crop:{
                                                        x:(1-width)/2,
                                                        y:(1-height)/2,
                                                        width,
                                                        height
                                                    },
                                                    aspect_ratio:"original"
                                                });
                                            }}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>

                                {options.crop && <>
                                    <div className="crop-dimensions">
                                        <small>SELECTED AREA</small>
                                        <strong>
                                            {Math.floor(asset.width *
                                                options.crop.width / 2)*2}
                                            {" × "}
                                            {Math.floor(asset.height *
                                                options.crop.height / 2)*2}
                                        </strong>
                                        <span>Estimated source pixels</span>
                                    </div>

                                    {[
                                        ["x","Left",0,1-options.crop.width],
                                        ["y","Top",0,1-options.crop.height],
                                        ["width","Width",0.05,1-options.crop.x],
                                        ["height","Height",0.05,1-options.crop.y],
                                    ].map(([key,label,min,max]) => (
                                        <Range
                                            key={key}
                                            label={label}
                                            min={min}
                                            max={Math.max(min,max)}
                                            step={0.001}
                                            value={options.crop[key]}
                                            change={value => change({
                                                crop:{
                                                    ...options.crop,
                                                    [key]:value
                                                },
                                                aspect_ratio:"original"
                                            })}
                                        />
                                    ))}
                                </>}

                                <button
                                    type="button"
                                    className="crop-reset"
                                    onClick={() => change({
                                        crop:null,
                                        aspect_ratio:"original"
                                    })}
                                >
                                    Reset crop
                                </button>

                                <p className="pe-note">
                                    Crop settings are saved with your
                                    project. Original media remains intact.
                                </p>
                            </div>
                        )}

                        {tool === "adjust" && <>
                            <h3>Video adjustments</h3>
                            {[
                                ["brightness","Brightness",-0.5,0.5],
                                ["contrast","Contrast",0.5,2],
                                ["saturation","Saturation",0,2],
                            ].map(([key,label,min,max]) => (
                                <Range
                                    key={key}
                                    label={label}
                                    value={options[key]}
                                    min={min}
                                    max={max}
                                    step={0.01}
                                    change={value => change({[key]:value})}
                                />
                            ))}

                            {[
                                ["grayscale","Black and white"],
                                ["blur","Blur entire video"],
                            ].map(([key,label]) => (
                                <label key={key}>
                                    <input
                                        type="checkbox"
                                        checked={options[key]}
                                        onChange={e => change({
                                            [key]:e.target.checked
                                        })}
                                    />
                                    {label}
                                </label>
                            ))}
                        </>}

                        {tool === "audio" && <>
                            <h3>Audio and speed</h3>
                            <Range
                                label="Playback speed"
                                value={options.speed}
                                min={0.5}
                                max={2}
                                step={0.05}
                                change={speed => change({speed})}
                            />
                            <Range
                                label="Volume"
                                value={options.volume}
                                min={0}
                                max={2}
                                step={0.05}
                                change={volume => change({volume})}
                            />
                            <label>
                                <input
                                    type="checkbox"
                                    checked={options.mute}
                                    onChange={e => change({
                                        mute:e.target.checked
                                    })}
                                />
                                Remove original audio
                            </label>
                        </>}

                        {tool === "subtitles" && asset && (
                            <SubtitleStudio key={assetId+":"+projectId} options={options} change={change} assets={assets} asset={asset} position={timelinePosition} seek={seekTimeline}/>
                        )}

                        {tool === "creative" && (
                            <CreativeTools
                                options={options}
                                change={change}
                                refresh={refresh}
                                duration={sequenceLength / (options.speed || 1)}
                                position={timelinePosition / (options.speed || 1)}
                            />
                        )}

                        {tool === "production" && (
                            <ProductionTools
                                options={options}
                                change={change}
                                assets={assets}
                                asset={asset}
                                refresh={refresh}
                                currentTime={() =>
                                    timelinePosition
                                }
                            />
                        )}

                        {tool === "fade" && <>
                            <h3>Video fades</h3>
                            {[
                                ["fade_in","Fade in"],
                                ["fade_out","Fade out"],
                            ].map(([key,label]) => (
                                <Range
                                    key={key}
                                    label={label}
                                    value={options[key]}
                                    min={0}
                                    max={Math.min(
                                        5,
                                        sequenceLength / options.speed
                                    )}
                                    step={0.1}
                                    change={value => change({[key]:value})}
                                />
                            ))}
                            <p className="pe-note">
                                Fades are applied during export.
                            </p>
                        </>}

                        <button
                            className="pe-reset"
                            onClick={() => change({
                                ...defaults(duration),
                                clips: options.clips,
                                audio_tracks: options.audio_tracks,
                                overlays: options.overlays,
                                intro: options.intro,
                                outro: options.outro,
                            })}
                        >
                            Reset adjustments
                        </button>
                    </fieldset>
                </aside>
            </div>

            {asset && (
                <UnifiedTimeline
                    clips={options.clips || []}
                    assets={assets}
                    change={change}
                    position={timelinePosition}
                    seek={seekTimeline}
                    selected={selectedClipId}
                    select={setSelectedClipId}
                />
            )}

            {asset && (
                <>
<TransitionControls
                    clips={options.clips || []}
                    selected={selectedClipId}
                    change={change}
                    seek={seekTimeline}
                />

</>
            )}

            {asset && (
                <SegmentManager
                    options={options}
                    assets={assets}
                    selected={selectedClipId}
                    refresh={refresh}
                    navigate={navigate}
                />
            )}

            {asset && (
                <AudioTimeline
                    options={options}
                    assets={assets}
                    duration={sequenceLength}
                    position={timelinePosition}
                    change={change}
                    seek={seekTimeline}
                />
            )}

            {asset && (
                <SubtitleTimeline
                    key={assetId + ":" + projectId}
                    options={options}
                    assets={assets}
                    position={timelinePosition}
                    change={change}
                    seek={seekTimeline}
                />
            )}

            {asset && (
                <GraphicsTimeline
                    options={options}
                    duration={sequenceLength}
                    position={timelinePosition}
                    seek={seekTimeline}
                    change={change}
                />
            )}

            <footer className="pe-footer">
                <span>Non-destructive editing · Original media protected</span>
                <button onClick={() => navigate?.("exports")}>
                    Open Export Centre
                </button>
            </footer>
        </section>
    );
}
