import "./AdvancedSubtitleControls.css";

export const captionPresets = {
    academy: {
        color: "#ffffff",
        background: "#101d35",
        backgroundOpacity: 0.95,
        size: 3,
        font: "Arial",
        bold: true,
        italic: false,
        position: "bottom",
        margin: 6,
        outline: 0.05,
        outlineColor: "#000000",
        shadow: 0,
    },

    cinematic: {
        color: "#ffffff",
        background: "#000000",
        backgroundOpacity: 0,
        size: 3.5,
        font: "Arial",
        bold: true,
        italic: false,
        position: "bottom",
        margin: 8,
        outline: 0.07,
        outlineColor: "#000000",
        shadow: 0.04,
    },

    documentary: {
        color: "#ffffff",
        background: "#000000",
        backgroundOpacity: 0.75,
        size: 2.75,
        font: "Helvetica",
        bold: false,
        italic: false,
        position: "bottom",
        margin: 5,
        outline: 0,
        outlineColor: "#000000",
        shadow: 0,
    },

    highlight: {
        color: "#101d35",
        background: "#d5b36a",
        backgroundOpacity: 1,
        size: 3.5,
        font: "Arial",
        bold: true,
        italic: false,
        position: "middle",
        margin: 6,
        outline: 0,
        outlineColor: "#000000",
        shadow: 0,
    },
};

export default function AdvancedSubtitleControls({
    options,
    change,
    assets = [],
}) {
    const style = {
        ...captionPresets.academy,
        ...(options.subtitleStyle || {}),
    };

    const update = patch => change({
        subtitleStyle: {...style, ...patch},
    });

    const audioIds = new Set(
        (options.audio_tracks || []).map(t => t.asset_id)
    );

    const narration = assets.filter(
        a => audioIds.has(a.id)
    );

    const slider = (label, key, min, max, step) => (
        <label className="asc-slider">
            <span>
                {label}
                <strong>
                    {Number(style[key]).toFixed(2)}
                </strong>
            </span>
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={style[key]}
                onChange={e => update({
                    [key]: Number(e.target.value),
                })}
            />
        </label>
    );

    return (
        <section className="asc-panel">
            <small>PROFESSIONAL CAPTION DESIGN</small>
            <h3>Caption appearance</h3>

            <label>
                Caption source
                <select
                    value={options.subtitleMode || "video"}
                    onChange={e => change({
                        subtitleMode: e.target.value,
                    })}
                >
                    <option value="video">
                        Original video captions
                    </option>
                    <option value="narration">
                        Replacement narration
                    </option>
                    <option value="both">
                        Video and narration
                    </option>
                </select>
            </label>

            {options.subtitleMode !== "video" &&
             options.subtitleMode && (
                <label>
                    Narration track
                    <select
                        value={options.subtitleAudioAsset || ""}
                        onChange={e => change({
                            subtitleAudioAsset: e.target.value,
                        })}
                    >
                        <option value="">
                            All active audio tracks
                        </option>
                        {narration.map(a => (
                            <option key={a.id} value={a.id}>
                                {a.title}
                            </option>
                        ))}
                    </select>
                </label>
            )}

            <div className="asc-presets">
                {Object.entries(captionPresets).map(
                    ([name, preset]) => (
                        <button
                            type="button"
                            key={name}
                            onClick={() => change({
                                subtitleStyle: {...preset},
                            })}
                        >
                            <span style={{
                                color: preset.color,
                                background: preset.background,
                                fontWeight: preset.bold
                                    ? 700 : 400,
                            }}>
                                Aa
                            </span>
                            {name}
                        </button>
                    )
                )}
            </div>

            <div className="asc-colors">
                {[
                    ["Text colour", "color"],
                    ["Background", "background"],
                    ["Outline colour", "outlineColor"],
                ].map(([label, key]) => (
                    <label key={key}>
                        {label}
                        <input
                            type="color"
                            value={style[key]}
                            onChange={e => update({
                                [key]: e.target.value,
                            })}
                        />
                        <span>{style[key]}</span>
                    </label>
                ))}
            </div>

            <button
                type="button"
                onClick={() => update({
                    backgroundOpacity:
                        style.backgroundOpacity > 0 ? 0 : 1,
                })}
            >
                {style.backgroundOpacity > 0
                    ? "Remove background"
                    : "Enable background"}
            </button>

            {slider(
                "Background opacity",
                "backgroundOpacity", 0, 1, 0.05
            )}

            <label>
                Font family
                <select
                    value={style.font}
                    onChange={e => update({
                        font: e.target.value,
                    })}
                >
                    {[
                        "Arial", "Helvetica", "Verdana",
                        "Georgia", "Courier New",
                        "DejaVu Sans",
                    ].map(font => (
                        <option key={font}>{font}</option>
                    ))}
                </select>
            </label>

            <div className="asc-toggles">
                <button
                    type="button"
                    className={style.bold ? "active" : ""}
                    onClick={() => update({
                        bold: !style.bold,
                    })}
                >
                    <b>Bold</b>
                </button>

                <button
                    type="button"
                    className={style.italic ? "active" : ""}
                    onClick={() => update({
                        italic: !style.italic,
                    })}
                >
                    <i>Italic</i>
                </button>
            </div>

            {slider("Font size", "size", 1.5, 6, 0.25)}
            {slider("Text outline", "outline", 0, 0.15, 0.01)}
            {slider("Text shadow", "shadow", 0, 0.15, 0.01)}
            {slider("Vertical margin", "margin", 0, 30, 1)}

            <label>Caption position</label>

            <div className="asc-toggles">
                {["top", "middle", "bottom"].map(p => (
                    <button
                        type="button"
                        key={p}
                        className={
                            style.position === p ? "active" : ""
                        }
                        onClick={() => update({
                            position: p,
                        })}
                    >
                        {p}
                    </button>
                ))}
            </div>

            <button
                type="button"
                onClick={() => change({
                    subtitleStyle: {
                        ...captionPresets.academy,
                    },
                })}
            >
                Reset caption style
            </button>

            <p className="pe-note">
                Caption styling is saved with the project
                and applied during MP4 rendering.
                Text outlines are available when the
                caption background is transparent.
            </p>
        </section>
    );
}
