import { getSegmentAudio } from "../utils/segmentAudio";
import { useEffect, useRef, useState } from "react";

import {
    Save,
    Download,
    Film,
    Files,
    FolderPlus,
    LoaderCircle,
    CheckCircle2,
} from "lucide-react";

import api, {
    editorAPI,
    mediaAPI,
} from "../services/api";

import "./SegmentManager.css";


const wait = ms =>
    new Promise(resolve => setTimeout(resolve, ms));


function describeError(error) {

    const data = error.response?.data;

    if (typeof data?.detail === "string") {
        return data.detail;
    }

    if (data && typeof data === "object") {
        return JSON.stringify(data);
    }

    return error.message || "Operation failed.";
}


export default function SegmentManager({
    options = {},
    assets = [],
    selected,
    refresh,
    navigate,
}) {

    const clips = options.clips || [];

    const index = clips.findIndex(
        clip => clip.id === selected
    );

    const clip = clips[index];

    const source = assets.find(
        asset => asset.id === clip?.asset_id
    );

    const [name, setName] = useState("");
    const [branding, setBranding] = useState(true);
    const [titlePages, setTitlePages] = useState(false);

    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [saved, setSaved] = useState(null);
    const [jobId, setJobId] = useState(null);

    const running = useRef(false);
    const mounted = useRef(true);

    useEffect(() => {

        mounted.current = true;

        return () => {
            mounted.current = false;
        };

    }, []);

    useEffect(() => {

        setName(
            clip
                ? `${source?.title || "Video"} - Part ${index + 1}`
                    .slice(0, 240)
                : ""
        );

    }, [selected, source?.title, index]);


    function segmentOptions(item) {

        const duration =
            (item.end - item.start) /
            (item.speed || 1) /
            (options.speed || 1);

        // SEGMENT_GRAPHICS_V1

        const segmentIndex = clips.findIndex(
            c => c.id === item.id
        );

        const segmentStart = clips
            .slice(0, Math.max(0, segmentIndex))
            .reduce((sum, c) =>
                sum + (c.end - c.start) / (c.speed || 1),
                0
            ) / (options.speed || 1);

        const segmentEnd = segmentStart + duration;

        const segmentGraphics = (options.overlays || [])
            .flatMap(layer => {

                const left = Math.max(
                    segmentStart, layer.start ?? 0
                );

                const right = Math.min(
                    segmentEnd, layer.end ?? Infinity
                );

                if (right <= left) return [];

                return [{
                    ...layer,
                    start: left - segmentStart,
                    end: right - segmentStart,

                    animation:
                        (layer.start ?? 0) < segmentStart
                            ? "none"
                            : layer.animation || "none",

                    exitAnimation:
                        (layer.end ?? Infinity) > segmentEnd
                            ? "none"
                            : layer.exitAnimation || "none",
                }];
            });

        const fadeIn = Math.min(
            Number(options.fade_in || 0),
            duration
        );

        const fadeOut = Math.min(
            Number(options.fade_out || 0),
            Math.max(0, duration - fadeIn)
        );

        return {
            ...options,

            clips: [{ ...item }],

            start: item.start,
            end: item.end,

            overlays: branding
                ? segmentGraphics
                : [],

            intro: titlePages
                ? options.intro || null
                : null,

            outro: titlePages
                ? options.outro || null
                : null,

            audio_tracks: getSegmentAudio(
                options,
                item,
                assets,
                titlePages,
            ),

            fade_in: fadeIn,
            fade_out: fadeOut,
        };
    }


    async function renderSegment(item, title) {

        setProgress(0);

        const response = await editorAPI.render({

            asset_id: item.asset_id,

            title,

            options: segmentOptions(item),

        });

        const id = response.data.id;

        setJobId(id);

        const deadline =
            Date.now() + 35 * 60 * 1000;

        while (Date.now() < deadline) {

            if (!mounted.current) {
                throw new Error(
                    "Editor closed. Check Export Centre."
                );
            }

            const status = await mediaAPI.exportStatus(id);

            const job = status.data;

            setProgress(Number(job.progress || 0));

            if (job.status === "completed") {
                return job;
            }

            if (
                job.status === "failed" ||
                job.status === "cancelled"
            ) {
                throw new Error(
                    job.error_message ||
                    "Segment rendering did not complete."
                );
            }

            await wait(2000);
        }

        throw new Error(
            "Still processing. Check Export Centre."
        );
    }


    async function saveToLibrary(job, title) {

        const response = await api.post(
            `exports/${job.id}/save-to-library/`,
            { title }
        );

        setSaved(response.data);

        return response.data;
    }


    async function downloadJob(job, title) {

        const response = await mediaAPI.file(
            job.download_url
        );

        const url = URL.createObjectURL(
            response.data
        );

        const anchor = document.createElement("a");

        anchor.href = url;

        anchor.download =
            title.replace(/[\\/:*?"<>|]/g, "_")
            + ".mp4";

        document.body.appendChild(anchor);

        anchor.click();
        anchor.remove();

        setTimeout(
            () => window.setTimeout(() => URL.revokeObjectURL(url), 60000),
            30000
        );
    }


    async function execute(action) {

        if (running.current || !clip || !name.trim()) {
            return;
        }

        running.current = true;

        setBusy(true);
        setError("");
        setMessage("");
        setSaved(null);
        setJobId(null);
        setProgress(0);

        const title = name.trim();

        try {

            if (action === "project") {

                await editorAPI.createProject({
                    title,

                    editor_state: {
                        asset_id: clip.asset_id,
                        options: segmentOptions(clip),
                    },
                });

                setMessage(
                    "Independent project created. " +
                    "Open it from your saved projects."
                );

            } else if (action === "all") {

                const snapshot = clips.map(
                    item => ({ ...item })
                );

                for (
                    let i = 0;
                    i < snapshot.length;
                    i++
                ) {

                    const item = snapshot[i];

                    const asset = assets.find(
                        entry => entry.id === item.asset_id
                    );

                    const partName =
                        `${asset?.title || "Video"} - Part ${i + 1}`
                            .slice(0, 240);

                    setMessage(
                        `Saving segment ${i + 1} of ${snapshot.length}...`
                    );

                    const job = await renderSegment(
                        item,
                        partName
                    );

                    await saveToLibrary(
                        job,
                        partName
                    );

                    await refresh?.();
                }

                setMessage(
                    `${snapshot.length} segments saved to Media Library.`
                );

            } else {

                setMessage("Rendering selected segment...");

                const job = await renderSegment(
                    clip,
                    title
                );

                if (action === "save") {

                    await saveToLibrary(job, title);

                    setMessage(
                        "Segment saved to Media Library."
                    );

                } else {

                    await downloadJob(job, title);

                    setMessage(
                        "Segment download requested."
                    );
                }

                await refresh?.();
            }

        } catch (error) {

            if (mounted.current) {
                setError(describeError(error));
                setMessage("");
            }

        } finally {

            running.current = false;

            if (mounted.current) {
                setBusy(false);
            }
        }
    }


    if (!clips.length) return null;


    return (

        <section className="sm-panel">

            <header className="sm-header">

                <div>
                    <small>INDEPENDENT VIDEO EXPORT</small>
                    <h3>Segment Manager</h3>
                </div>

                <Film size={25}/>

            </header>

            {!clip ? (

                <p className="sm-note">
                    Select a segment on the video timeline
                    to save or download it independently.
                </p>

            ) : (

                <>

                    <div className="sm-selection">

                        <Film size={22}/>

                        <div>
                            <strong>
                                Segment {index + 1}
                                {" of "}
                                {clips.length}
                            </strong>

                            <small>
                                Source:
                                {" "}
                                {clip.start.toFixed(2)}s
                                {" — "}
                                {clip.end.toFixed(2)}s
                            </small>
                        </div>

                        <strong>
                            {(
                                (clip.end - clip.start) /
                                (clip.speed || 1) /
                                (options.speed || 1)
                            ).toFixed(2)}s
                        </strong>

                    </div>

                    <label className="sm-label">

                        Segment name

                        <input
                            value={name}
                            maxLength={240}
                            disabled={busy}
                            onChange={event =>
                                setName(event.target.value)
                            }
                        />

                    </label>

                    <div className="sm-settings">

                        <label>

                            <input
                                type="checkbox"
                                checked={branding}
                                disabled={busy}
                                onChange={event =>
                                    setBranding(event.target.checked)
                                }
                            />

                            Include branding and overlays

                        </label>

                        <label>

                            <input
                                type="checkbox"
                                checked={titlePages}
                                disabled={busy}
                                onChange={event =>
                                    setTitlePages(event.target.checked)
                                }
                            />

                            Include opening and closing

                        </label>

                    </div>

                    <p className="sm-note">

                        MP4 export. Original clip audio,
                        editing adjustments, background music
                        and voiceovers are retained.
                        Added audio is synchronized automatically
                        with the selected segment.

                    </p>

                    <div className="sm-actions">

                        {[
                            ["save", Save, "Save Segment"],
                            ["download", Download, "Download Segment"],
                            ["project", FolderPlus, "Open as New Project"],
                            ["all", Files, "Save All Segments"],
                        ].map(([action, Icon, label]) => (

                            <button
                                key={action}
                                type="button"
                                className={
                                    action === "save"
                                        ? "sm-primary"
                                        : ""
                                }
                                disabled={
                                    busy || !name.trim()
                                }
                                onClick={() => execute(action)}
                            >

                                <Icon size={18}/>

                                {label}

                            </button>

                        ))}

                    </div>

                </>

            )}

            {busy && (

                <div className="sm-progress">

                    <LoaderCircle
                        size={18}
                        className="spin"
                    />

                    <progress
                        max="100"
                        value={progress}
                    />

                    <strong>
                        {Math.round(progress)}%
                    </strong>

                </div>

            )}

            {message && (

                <div className="sm-message">

                    {!busy && <CheckCircle2 size={18}/>}

                    {message}

                </div>

            )}

            {error && (

                <div className="sm-error">
                    {error}
                </div>

            )}

            {saved && (

                <button
                    type="button"
                    onClick={() => navigate?.("library")}
                >
                    Open Media Library
                </button>

            )}

            {jobId && !busy && (

                <button
                    type="button"
                    onClick={() => navigate?.("exports")}
                >
                    Open Export Centre
                </button>

            )}

        </section>

    );
}
