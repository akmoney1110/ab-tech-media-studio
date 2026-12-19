import {
    useState,
    useEffect,
    useRef,
} from "react";

import {
    ImagePlus,
    Upload,
    Download,
    Crop,
    RotateCw,
    RotateCcw,
    FlipHorizontal,
    FlipVertical,
    Undo2,
    Redo2,
    Maximize,
    ZoomIn,
    ZoomOut,
    SlidersHorizontal,
    WandSparkles,
    Image as ImageIcon,
    Layers,
    Save,
    Check,
    LoaderCircle,
    X,
    FolderOpen,
    RefreshCw,
    Move,
    Eye,
    Scissors,
} from "lucide-react";

import {
    imageAPI,
    mediaAPI,
} from "../services/api";

import "./ProfessionalImageStudio.css";


const defaults = {
    rotation: 0,
    flip_horizontal: false,
    flip_vertical: false,
    brightness: 1,
    contrast: 1,
    saturation: 1,
    sharpness: 1,
    exposure: 0,
    warmth: 0,
    blur: 0,
    opacity: 1,
    filter: "original",
    crop: null,
    width: null,
    height: null,
    resize_mode: "contain",
    background: null,
    format: "png",
    quality: 95,
    lossless: false,
};


const filters = [
    ["original", "Original", ""],
    ["cinematic", "Cinema", "saturate(.75) contrast(1.2)"],
    ["vivid", "Vivid", "saturate(1.5) contrast(1.12)"],
    ["warm", "Golden", "sepia(.25)"],
    ["cool", "Cool", "hue-rotate(12deg)"],
    ["soft", "Soft", "contrast(.85) brightness(1.08)"],
    ["grayscale", "Grayscale", "grayscale(1)"],
    ["sepia", "Vintage", "sepia(1)"],
    ["monochrome", "Mono", "grayscale(1) contrast(1.4)"],
    ["high-contrast", "Drama", "contrast(1.6)"],
    ["negative", "Negative", "invert(1)"],
];


const presets = [
    ["YouTube thumbnail", 1280, 720],
    ["Full HD", 1920, 1080],
    ["Instagram square", 1080, 1080],
    ["Instagram portrait", 1080, 1350],
    ["Story / Reel", 1080, 1920],
    ["Website banner", 1920, 600],
    ["Presentation", 1600, 900],
    ["Business card", 1050, 600],
    ["A4 portrait", 2480, 3508],
];


function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}


function RangeControl({
    label,
    value,
    min,
    max,
    step = .01,
    change,
}) {
    return (
        <div className="pis-range">
            <div>
                <span>{label}</span>
                <strong>{Number(value).toFixed(
                    step >= 1 ? 0 : 2
                )}</strong>
            </div>

            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={e => change(Number(e.target.value))}
            />
        </div>
    );
}


export default function ProfessionalImageStudio({
    assets = [],
    refresh,
    navigate,
    active=true,
}) {

    const [asset, setAsset] = useState(null);
    const [options, setOptions] = useState({...defaults});
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);

    const [original, setOriginal] = useState("");
    const [preview, setPreview] = useState("");
    const [previewLoading, setPreviewLoading] = useState(false);

    const [panel, setPanel] = useState("adjust");
    const [zoom, setZoom] = useState(100);
    const [compare, setCompare] = useState(false);

    const [title, setTitle] = useState("Untitled image");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [showLibrary, setShowLibrary] = useState(false);
    const [cropMode, setCropMode] = useState(false);
    const [cropDraft, setCropDraft] = useState(null);

    const [result, setResult] = useState(null);

    const fileInput = useRef(null);
    const stage = useRef(null);
    const cropImage = useRef(null);
    const drag = useRef(null);
    const previewURL = useRef("");
    const originalURL = useRef("");

    const images = assets.filter(
        item => item.asset_type === "image"
    );


    function change(patch) {
        setPast(items => [...items.slice(-49), options]);
        setFuture([]);
        setOptions(current => ({...current, ...patch}));
        setResult(null);
    }


    function undo() {
        if (!past.length) return;

        setFuture(items => [options, ...items]);
        setOptions(past[past.length - 1]);
        setPast(items => items.slice(0, -1));
        setResult(null);
    }


    function redo() {
        if (!future.length) return;

        setPast(items => [...items, options]);
        setOptions(future[0]);
        setFuture(items => items.slice(1));
        setResult(null);
    }


    function selectImage(item) {
        setAsset(item);
        setTitle(item.title.replace(/\.[^.]+$/, ""));
        setOptions({...defaults});
        setPast([]);
        setFuture([]);
        setZoom(100);
        setCompare(false);
        setCropMode(false);
        setCropDraft(null);
        setShowLibrary(false);
        setResult(null);
        setMessage("");
        setError("");
    }


    useEffect(() => {

        if (!asset?.id) return;

        let cancelled = false;

        setOriginal("");
        setPreview("");

        mediaAPI.file(`/api/media/assets/${asset.id}/file/`)
            .then(response => {

                if (cancelled) return;

                const blob = new Blob(
                    [response.data],
                    {type: asset.mime_type || "image/png"}
                );

                const url = URL.createObjectURL(blob);

                if (originalURL.current) {
                    URL.revokeObjectURL(originalURL.current);
                }

                originalURL.current = url;
                setOriginal(url);
            })
            .catch(() => {
                if (!cancelled) {
                    setError("Unable to load original image.");
                }
            });

        return () => {
            cancelled = true;
        };

    }, [asset?.id]);


    useEffect(() => {

        if (!asset?.id) return;

        const controller = new AbortController();

        setPreviewLoading(true);

        const timer = setTimeout(async () => {

            try {
                const response = await imageAPI.preview({
                    asset_id: asset.id,
                    options,
                }, controller.signal);

                if (controller.signal.aborted) return;

                const url = URL.createObjectURL(response.data);

                if (previewURL.current) {
                    URL.revokeObjectURL(previewURL.current);
                }

                previewURL.current = url;

                setPreview(url);
                setError("");

            } catch (err) {

                if (!controller.signal.aborted) {

                    let detail = "Unable to update preview.";

                    if (err.response?.data instanceof Blob) {
                        try {
                            const data = JSON.parse(
                                await err.response.data.text()
                            );

                            detail = typeof data.detail === "string"
                                ? data.detail
                                : JSON.stringify(data);

                        } catch {}
                    }

                    if (!controller.signal.aborted) {
                        setError(detail);
                    }
                }

            } finally {

                if (!controller.signal.aborted) {
                    setPreviewLoading(false);
                }
            }

        }, 350);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };

    }, [asset?.id, options]);


    useEffect(() => () => {

        if (previewURL.current) {
            URL.revokeObjectURL(previewURL.current);
        }

        if (originalURL.current) {
            URL.revokeObjectURL(originalURL.current);
        }

    }, []);


    useEffect(() => {

        function keyboard(event) {

            if(
                !active||
                busy||
                event.defaultPrevented||
                event.target?.isContentEditable
            )return;

            if (["INPUT", "TEXTAREA", "SELECT"].includes(
                event.target.tagName
            )) return;

            if ((event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === "z") {

                event.preventDefault();

                if (event.shiftKey) redo();
                else undo();
            }

            if (event.key === "Escape") {
                setCropMode(false);
                setShowLibrary(false);
            }
        }

        window.addEventListener("keydown", keyboard);

        return () =>
            window.removeEventListener("keydown", keyboard);

    }, [past, future, options, active, busy]);


    async function upload(file) {

        if (!file) return;

        if (file.size > 20 * 1024 * 1024) {
            setError("Maximum image upload size is 20 MB.");
            return;
        }

        if (!window.confirm(
            "Confirm that you have permission to edit this image."
        )) return;

        setBusy(true);
        setError("");

        try {
            const response = await imageAPI.upload(file);

            selectImage({
                ...response.data,
                mime_type: "image/png",
            });

            setMessage("Image imported successfully.");

            await refresh?.();

        } catch (err) {

            setError(
                err.response?.data?.detail ||
                "Unable to upload image."
            );

        } finally {
            setBusy(false);
        }
    }


    function cropPoint(event) {

        const rect = cropImage.current.getBoundingClientRect();

        return {
            x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
            y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
        };
    }


    function startCrop(event) {

        if (!cropMode || !cropImage.current) return;

        event.preventDefault();

        event.currentTarget.setPointerCapture(event.pointerId);

        drag.current = cropPoint(event);

        setCropDraft({
            ...drag.current,
            width: 0,
            height: 0,
        });
    }


    function moveCrop(event) {

        if (!drag.current) return;

        const point = cropPoint(event);

        setCropDraft({
            x: Math.min(point.x, drag.current.x),
            y: Math.min(point.y, drag.current.y),
            width: Math.abs(point.x - drag.current.x),
            height: Math.abs(point.y - drag.current.y),
        });
    }


    function applyCrop() {

        if (!cropDraft ||
            cropDraft.width < .01 ||
            cropDraft.height < .01) {

            setError("Select a larger crop area.");
            return;
        }

        change({crop: cropDraft});
        setCropMode(false);
        setCropDraft(null);
    }


    async function exportImage(download = false) {

        if (!asset) return;

        setBusy(true);
        setError("");
        setMessage("");

        try {
            const response = await imageAPI.edit({
                asset_id: asset.id,
                title: title.trim() || "Edited image",
                options,
            });

            const saved = response.data.asset;

            setResult(response.data.result);
            setMessage("Image saved to Media Library.");

            if (download) {

                const file = await mediaAPI.file(saved.file_url);

                const url = URL.createObjectURL(file.data);

                const anchor = document.createElement("a");

                anchor.href = url;
                anchor.download = saved.original_filename;

                document.body.appendChild(anchor);
                anchor.click();
                anchor.remove();

                setTimeout(
                    () => URL.revokeObjectURL(url),
                    60000
                );
            }

            await refresh?.();

        } catch (err) {

            const detail = err.response?.data?.detail;

            setError(
                typeof detail === "string"
                    ? detail
                    : JSON.stringify(
                        err.response?.data ||
                        {detail: "Unable to export image."}
                    )
            );

        } finally {
            setBusy(false);
        }
    }


    const displayedImage =
        compare || cropMode
            ? original
            : preview || original;


    return (
        <div className="pis-root">

            <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={event => {
                    upload(event.target.files?.[0]);
                    event.target.value = "";
                }}
            />

            <header className="pis-header">

                <div className="pis-brand">
                    <ImageIcon size={25}/>
                    <div>
                        <small>AB CREATIVE SUITE</small>
                        <h2>Professional Image Studio</h2>
                    </div>
                </div>

                <div className="pis-actions">

                    <button
                        onClick={() => fileInput.current.click()}
                        disabled={busy}
                    >
                        <Upload size={16}/> Import
                    </button>

                    <button onClick={() => setShowLibrary(true)}>
                        <FolderOpen size={16}/> Library
                    </button>

                    <button
                        disabled={!past.length || busy}
                        onClick={undo}
                        title="Undo"
                    >
                        <Undo2 size={18}/>
                    </button>

                    <button
                        disabled={!future.length || busy}
                        onClick={redo}
                        title="Redo"
                    >
                        <Redo2 size={18}/>
                    </button>

                    <button
                        className="pis-gold"
                        disabled={!asset || busy || previewLoading}
                        onClick={() => setPanel("export")}
                    >
                        <Download size={17}/> Export
                    </button>

                </div>

            </header>

            {error && <div className="pis-error">{error}</div>}

            {message && (
                <div className="pis-success">
                    <Check size={17}/> {message}
                </div>
            )}

            <div className="pis-workspace">

                <nav className="pis-toolbar">

                    {[
                        ["adjust", SlidersHorizontal, "Adjust"],
                        ["crop", Crop, "Crop"],
                        ["transform", Move, "Transform"],
                        ["filters", WandSparkles, "Filters"],
                        ["resize", Maximize, "Resize"],
                        ["background", Layers, "Background"],
                        ["export", Download, "Export"],
                    ].map(([id, Icon, label]) => (

                        <button
                            key={id}
                            className={panel === id ? "active" : ""}
                            onClick={() => setPanel(id)}
                            title={label}
                        >
                            <Icon size={22}/>
                            <span>{label}</span>
                        </button>

                    ))}

                </nav>

                <main className="pis-center">

                    <div className="pis-canvas-header">

                        <span>
                            {asset
                                ? `${asset.width} × ${asset.height} source`
                                : "Image workspace"}
                        </span>

                        <button
                            disabled={!asset || cropMode}
                            className={compare ? "active" : ""}
                            onClick={() => setCompare(!compare)}
                        >
                            <Eye size={16}/>
                            {compare ? "Original" : "Before / After"}
                        </button>

                    </div>

                    <div
                        ref={stage}
                        className="pis-stage"
                        onDragOver={event => event.preventDefault()}
                        onDrop={event => {
                            event.preventDefault();
                            if (!busy) upload(event.dataTransfer.files?.[0]);
                        }}
                    >

                        {!asset ? (

                            <div className="pis-empty">
                                <div className="pis-empty-icon">
                                    <ImagePlus size={44}/>
                                </div>
                                <h2>Create something exceptional.</h2>
                                <p>
                                    Drop an image here or import
                                    from your Media Library.
                                </p>
                                <button
                                    className="pis-gold"
                                    disabled={busy}
                                    onClick={() => fileInput.current.click()}
                                >
                                    <Upload size={18}/> Open image
                                </button>
                                <small>PNG · JPEG · WEBP</small>
                            </div>

                        ) : (

                            <div
                                className="pis-image-holder"
                                style={{width: `${zoom}%`}}
                            >

                                {displayedImage && (
                                    <div
                                        className={`pis-image-wrap ${
                                            cropMode ? "cropping" : ""
                                        }`}
                                        onPointerDown={startCrop}
                                        onPointerMove={moveCrop}
                                        onPointerUp={() => drag.current = null}
                                        onPointerCancel={() => drag.current = null}
                                    >

                                        <img
                                            ref={cropImage}
                                            src={displayedImage}
                                            alt="Image editing preview"
                                            draggable={false}
                                        />

                                        {cropMode && cropDraft && (

                                            <div
                                                className="pis-crop-selection"
                                                style={{
                                                    left: `${cropDraft.x * 100}%`,
                                                    top: `${cropDraft.y * 100}%`,
                                                    width: `${cropDraft.width * 100}%`,
                                                    height: `${cropDraft.height * 100}%`,
                                                }}
                                            >
                                                <i/><i/><i/><i/>
                                            </div>

                                        )}

                                    </div>
                                )}

                            </div>

                        )}

                        {previewLoading && !compare && !cropMode && (
                            <div className="pis-loading">
                                <LoaderCircle size={16}/>
                                Updating preview
                            </div>
                        )}

                        {cropMode && (
                            <div className="pis-crop-actions">
                                <button onClick={() => setCropMode(false)}>
                                    Cancel
                                </button>
                                <button
                                    className="pis-gold"
                                    onClick={applyCrop}
                                >
                                    <Check size={16}/> Apply crop
                                </button>
                            </div>
                        )}

                    </div>

                    <footer className="pis-canvas-footer">

                        <button onClick={() => setZoom(z => Math.max(25,z-25))}>
                            <ZoomOut size={18}/>
                        </button>

                        <input
                            type="range"
                            min="25"
                            max="200"
                            value={zoom}
                            onChange={e => setZoom(Number(e.target.value))}
                        />

                        <button onClick={() => setZoom(z => Math.min(200,z+25))}>
                            <ZoomIn size={18}/>
                        </button>

                        <span>{zoom}%</span>

                        <button onClick={() => setZoom(100)}>Fit</button>

                        <button onClick={() => {
                            if (document.fullscreenElement) {
                                document.exitFullscreen?.();
                            } else {
                                stage.current?.requestFullscreen?.();
                            }
                        }}>
                            <Maximize size={17}/>
                        </button>

                    </footer>

                </main>

                <aside className="pis-inspector">

                    <div className="pis-inspector-heading">
                        <small>IMAGE PROPERTIES</small>
                        <h3>{panel.charAt(0).toUpperCase() + panel.slice(1)}</h3>
                    </div>

                    {!asset ? (
                        <p className="pis-muted">
                            Import an image to begin editing.
                        </p>
                    ) : (

                        <>

                            {panel === "adjust" && (

                                <>

                                    {[
                                        ["brightness", "Brightness", 0, 3],
                                        ["contrast", "Contrast", 0, 3],
                                        ["saturation", "Saturation", 0, 3],
                                        ["exposure", "Exposure", -2, 2],
                                        ["warmth", "Temperature", -1, 1],
                                        ["sharpness", "Sharpness", 0, 4],
                                        ["blur", "Blur", 0, 30],
                                        ["opacity", "Opacity", 0, 1],
                                    ].map(([key, label, min, max]) => (

                                        <RangeControl
                                            key={key}
                                            label={label}
                                            value={options[key]}
                                            min={min}
                                            max={max}
                                            change={value => change({[key]: value})}
                                        />

                                    ))}

                                    <button onClick={() => change({
                                        brightness: 1,
                                        contrast: 1,
                                        saturation: 1,
                                        exposure: 0,
                                        warmth: 0,
                                        sharpness: 1,
                                        blur: 0,
                                        opacity: 1,
                                    })}>
                                        <RefreshCw size={16}/> Reset adjustments
                                    </button>

                                </>

                            )}

                            {panel === "crop" && (

                                <>

                                    <p className="pis-muted">
                                        Drag across the original image
                                        to select the area to retain.
                                    </p>

                                    <button
                                        className="pis-gold"
                                        onClick={() => {
                                            setZoom(100);
                                            setCompare(false);
                                            setCropDraft(options.crop);
                                            setCropMode(true);
                                        }}
                                    >
                                        <Crop size={17}/> Select crop area
                                    </button>

                                    <button onClick={() => change({crop: null})}>
                                        Remove crop
                                    </button>

                                    {[
                                        ["Square", 1],
                                        ["Landscape 16:9", 16/9],
                                        ["Portrait 9:16", 9/16],
                                        ["Classic 4:3", 4/3],
                                    ].map(([label, ratio]) => (

                                        <button
                                            key={label}
                                            onClick={() => {

                                                const sourceRatio =
                                                    asset.width / asset.height;

                                                const width =
                                                    Math.min(1, ratio / sourceRatio);

                                                const height =
                                                    Math.min(1, sourceRatio / ratio);

                                                change({
                                                    crop: {
                                                        x: (1-width)/2,
                                                        y: (1-height)/2,
                                                        width,
                                                        height,
                                                    },
                                                });
                                            }}
                                        >
                                            {label}
                                        </button>

                                    ))}

                                </>

                            )}

                            {panel === "transform" && (

                                <>

                                    <div className="pis-two">

                                        <button onClick={() => change({
                                            rotation: (options.rotation - 90) % 360,
                                        })}>
                                            <RotateCcw size={22}/> Left
                                        </button>

                                        <button onClick={() => change({
                                            rotation: (options.rotation + 90) % 360,
                                        })}>
                                            <RotateCw size={22}/> Right
                                        </button>

                                        <button onClick={() => change({
                                            flip_horizontal: !options.flip_horizontal,
                                        })}>
                                            <FlipHorizontal size={22}/> Horizontal
                                        </button>

                                        <button onClick={() => change({
                                            flip_vertical: !options.flip_vertical,
                                        })}>
                                            <FlipVertical size={22}/> Vertical
                                        </button>

                                    </div>

                                    <RangeControl
                                        label="Rotation"
                                        min={-180}
                                        max={180}
                                        step={1}
                                        value={options.rotation}
                                        change={rotation => change({rotation})}
                                    />

                                </>

                            )}

                            {panel === "filters" && (

                                <div className="pis-filters">

                                    {filters.map(([id, label, css]) => (

                                        <button
                                            key={id}
                                            className={
                                                options.filter === id ? "active" : ""
                                            }
                                            onClick={() => change({filter: id})}
                                        >
                                            <img
                                                src={original}
                                                style={{filter: css}}
                                                alt=""
                                            />
                                            <span>{label}</span>
                                        </button>

                                    ))}

                                </div>

                            )}

                            {panel === "resize" && (

                                <>

                                    <label>Width in pixels</label>

                                    <input
                                        key={`width-${options.width}`}
                                        type="number"
                                        min="1"
                                        max="4096"
                                        defaultValue={options.width || ""}
                                        placeholder={String(asset.width)}
                                        onBlur={e => change({
                                            width: e.target.value
                                                ? clamp(Number(e.target.value),1,4096)
                                                : null,
                                        })}
                                    />

                                    <label>Height in pixels</label>

                                    <input
                                        key={`height-${options.height}`}
                                        type="number"
                                        min="1"
                                        max="4096"
                                        defaultValue={options.height || ""}
                                        placeholder={String(asset.height)}
                                        onBlur={e => change({
                                            height: e.target.value
                                                ? clamp(Number(e.target.value),1,4096)
                                                : null,
                                        })}
                                    />

                                    <label>Resize method</label>

                                    <select
                                        value={options.resize_mode}
                                        onChange={e => change({
                                            resize_mode: e.target.value,
                                        })}
                                    >
                                        <option value="contain">Fit inside canvas</option>
                                        <option value="cover">Fill and crop</option>
                                        <option value="stretch">Stretch</option>
                                    </select>

                                    <h4>Popular dimensions</h4>

                                    {presets.map(([label,width,height]) => (

                                        <button
                                            className="pis-preset"
                                            key={label}
                                            onClick={() => change({width,height})}
                                        >
                                            <span>{label}</span>
                                            <small>{width} × {height}</small>
                                        </button>

                                    ))}

                                    <button onClick={() => change({
                                        width: null,
                                        height: null,
                                    })}>
                                        Original dimensions
                                    </button>

                                </>

                            )}

                            {panel === "background" && (

                                <>

                                    <p className="pis-muted">
                                        Fill transparent areas with
                                        a solid background color.
                                    </p>

                                    <button onClick={() => change({background: null})}>
                                        Preserve transparency
                                    </button>

                                    <input
                                        type="color"
                                        value={options.background || "#ffffff"}
                                        onChange={e => change({
                                            background: e.target.value,
                                        })}
                                    />

                                    <div className="pis-swatches">

                                        {[
                                            "#ffffff",
                                            "#000000",
                                            "#101D35",
                                            "#D5B36A",
                                            "#F2F4F7",
                                            "#1D4ED8",
                                            "#DC2626",
                                            "#16A34A",
                                        ].map(color => (

                                            <button
                                                key={color}
                                                style={{background: color}}
                                                title={color}
                                                onClick={() => change({background: color})}
                                            />

                                        ))}

                                    </div>

                                </>

                            )}

                            {panel === "export" && (

                                <>

                                    <label>Image name</label>

                                    <input
                                        value={title}
                                        maxLength={200}
                                        onChange={e => setTitle(e.target.value)}
                                    />

                                    <label>File format</label>

                                    <select
                                        value={options.format}
                                        onChange={e => change({format: e.target.value})}
                                    >
                                        <option value="png">PNG — lossless</option>
                                        <option value="jpeg">JPEG — photography</option>
                                        <option value="webp">WebP — optimized</option>
                                    </select>

                                    {options.format !== "png" && (

                                        <RangeControl
                                            label="Export quality"
                                            value={options.quality}
                                            min={10}
                                            max={100}
                                            step={1}
                                            change={quality => change({quality})}
                                        />

                                    )}

                                    {options.format === "webp" && (

                                        <label className="pis-check">

                                            <input
                                                type="checkbox"
                                                checked={options.lossless}
                                                onChange={e => change({
                                                    lossless: e.target.checked,
                                                })}
                                            />

                                            Lossless compression

                                        </label>

                                    )}

                                    <button
                                        className="pis-gold"
                                        disabled={busy || previewLoading}
                                        onClick={() => exportImage(true)}
                                    >
                                        <Download size={18}/>
                                        {busy ? "Processing..." : "Export image"}
                                    </button>

                                    <button
                                        disabled={busy || previewLoading}
                                        onClick={() => exportImage(false)}
                                    >
                                        <Save size={18}/> Save to Media Library
                                    </button>

                                    {result && (

                                        <div className="pis-result">
                                            <Check size={20}/>
                                            <strong>Export complete</strong>
                                            <span>
                                                {result.width} × {result.height}
                                            </span>
                                            <span>
                                                {(result.file_size/1024).toFixed(1)} KB
                                            </span>
                                            <span>
                                                {result.space_saved_percent >= 0
                                                    ? `${result.space_saved_percent}% smaller`
                                                    : `${Math.abs(result.space_saved_percent)}% larger`}
                                            </span>
                                        </div>

                                    )}

                                </>

                            )}

                            <div className="pis-reset">

                                <button
                                    disabled={busy}
                                    onClick={() => change({...defaults})}
                                >
                                    <RefreshCw size={15}/> Reset all edits
                                </button>

                            </div>

                        </>

                    )}

                </aside>

            </div>

            {showLibrary && (

                <div className="pis-modal-backdrop">

                    <div className="pis-modal">

                        <header>
                            <div>
                                <small>YOUR CREATIVE ASSETS</small>
                                <h2>Image Library</h2>
                            </div>
                            <button onClick={() => setShowLibrary(false)}>
                                <X size={22}/>
                            </button>
                        </header>

                        <button
                            className="pis-gold"
                            disabled={busy}
                            onClick={() => fileInput.current.click()}
                        >
                            <Upload size={17}/> Upload new image
                        </button>

                        <div className="pis-library">

                            {images.map(item => (

                                <button
                                    key={item.id}
                                    onClick={() => selectImage(item)}
                                >
                                    <ImageIcon size={28}/>
                                    <strong>{item.title}</strong>
                                    <small>
                                        {item.width} × {item.height}
                                    </small>
                                </button>

                            ))}

                        </div>

                        {!images.length && (
                            <p className="pis-muted">
                                No images in your library yet.
                            </p>
                        )}

                    </div>

                </div>

            )}

        </div>
    );
}

// PHOTO_KEYBOARD_ISOLATION_V1
