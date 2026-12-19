import GraphicInspector from "./GraphicInspector";
import { useState } from "react";
import { uploadGraphic } from "../services/api";
import {
    Type, ImagePlus, Stamp, Trash2,
    GraduationCap, Plus
} from "lucide-react";

const titlePage = (title) => ({
    enabled: true,
    title,
    organization: "FIRST TECH ACADEMY",
    subtitle: "",
    tagline: "Education. simplified.",
    duration: 5,
    primary: "#101D35",
    secondary: "#D5B36A",
});

export default function CreativeTools({
    options,
    change,
    refresh,
    duration = 0,
    position = 0,
}) {
    const overlays = options.overlays || [];
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    function add(item) {
        if (overlays.length >= 20) {
            setError("Maximum 20 overlays.");
            return;
        }

        change({overlays: [...overlays, item]});
    }

    function update(index, patch) {
        change({
            overlays: overlays.map((item, i) =>
                i === index ? {...item, ...patch} : item
            ),
        });
    }

    function remove(index) {
        change({
            overlays: overlays.filter((_, i) => i !== index),
        });
    }

    async function upload(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        setUploading(true);
        setError("");

        try {
            const response = await uploadGraphic(file);

            add({
                type: "image",
                asset_id: response.data.id,
                x: 0.88,
                y: 0.12,
                scale: 0.15,
                opacity: 1,
            });

            await refresh?.();

        } catch (e) {
            setError(
                e.response?.data?.detail ||
                "Image upload failed."
            );
        } finally {
            setUploading(false);
            event.target.value = "";
        }
    }

    function academyBranding() {
        const next = [...overlays];

        if (!next.some(item =>
            item.type === "text" &&
            item.text === "FIRST TECH ACADEMY"
        )) {
            if (next.length >= 20) {
                setError("Maximum 20 overlays.");
                return;
            }

            next.push({
                type: "text",
                text: "FIRST TECH ACADEMY",
                x: 0.5,
                y: 0.95,
                size: 24,
                color: "#D5B36A",
                opacity: 0.7,
            });
        }

        change({
            overlays: next,
            intro: titlePage("Welcome to First Tech Academy"),
            outro: titlePage("Lesson Complete"),
        });
    }

    return (
        <div className="pe-creative">
            <h3>Creative Canvas</h3>

            {error && <div className="pe-error">{error}</div>}

            <button onClick={academyBranding}>
                <GraduationCap size={17}/>
                Apply Academy Branding
            </button>

            <div className="pe-creative-actions">
                <button onClick={() => add({
                    type: "text",
                    text: "Your text here",
                    x: 0.5,
                    y: 0.8,
                    size: 48,
                    color: "#FFFFFF",
                    opacity: 1,
                })}>
                    <Type size={16}/> Add text
                </button>

                <button onClick={() => add({
                    type: "text",
                    text: "FIRST TECH ACADEMY",
                    x: 0.5,
                    y: 0.95,
                    size: 24,
                    color: "#D5B36A",
                    opacity: 0.6,
                })}>
                    <Stamp size={16}/> Watermark
                </button>
            </div>

            <label className="pe-upload-graphic">
                <ImagePlus size={18}/>
                {uploading ? "Uploading..." : "Upload image or logo"}
                <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading}
                    onChange={upload}
                />
            </label>

            {overlays.map((item, index) => (
                <div className="pe-creative-card" key={index}>
                    <div className="pe-creative-heading">
                        <strong>
                            {item.type === "text" ? "Text" : "Image"}
                            {" "}{index + 1}
                        </strong>

                        <button onClick={() => remove(index)}>
                            <Trash2 size={15}/>
                        </button>
                    </div>

                    {item.type === "text" && <>
                        <textarea
                            value={item.text}
                            maxLength={1000}
                            onChange={e => update(index, {
                                text: e.target.value
                            })}
                        />

                        <label>
                            Text colour
                            <input
                                type="color"
                                value={item.color}
                                onChange={e => update(index, {
                                    color: e.target.value
                                })}
                            />
                        </label>
                    </>}

                    {[
                        ["x", "Horizontal position", 0, 1, 0.01],
                        ["y", "Vertical position", 0, 1, 0.01],
                        ["opacity", "Opacity", 0, 1, 0.01],
                        item.type === "text"
                            ? ["size", "Text size", 12, 300, 1]
                            : ["scale", "Image size", 0.02, 1, 0.01],
                    ].map(([key,label,min,max,step]) => (
                        <label key={key}>
                            {label}: {Number(item[key]).toFixed(2)}
                            <input
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={item[key]}
                                onChange={e => update(index, {
                                    [key]: Number(e.target.value)
                                })}
                            />
                        </label>
                    ))}

                    <GraphicInspector
                        item={item}
                        index={index}
                        overlays={overlays}
                        change={change}
                        duration={duration}
                        position={position}
                    />

                </div>
            ))}

            {[
                ["intro", "Opening page", "Welcome"],
                ["outro", "Closing page", "Lesson Complete"],
            ].map(([key,label,fallback]) => {
                const page = options[key] || {
                    ...titlePage(fallback),
                    enabled: false,
                };

                function patch(values) {
                    change({
                        [key]: {...page, ...values}
                    });
                }

                return (
                    <div className="pe-creative-card" key={key}>
                        <label>
                            <input
                                type="checkbox"
                                checked={page.enabled}
                                onChange={e => patch({
                                    enabled: e.target.checked
                                })}
                            />
                            {label}
                        </label>

                        {page.enabled && <>
                            <div
                                className="pe-title-preview"
                                style={{
                                    background: page.primary,
                                    color: page.secondary,
                                }}
                            >
                                <small>{page.organization}</small>
                                <strong>{page.title}</strong>
                                <span>{page.subtitle}</span>
                                <small>{page.tagline}</small>
                            </div>

                            {[
                                ["organization", "Organization", 100],
                                ["title", "Title", 150],
                                ["subtitle", "Subtitle", 200],
                                ["tagline", "Tagline", 100],
                            ].map(([field,name,max]) => (
                                <label key={field}>
                                    {name}
                                    <input
                                        value={page[field]}
                                        maxLength={max}
                                        onChange={e => patch({
                                            [field]: e.target.value
                                        })}
                                    />
                                </label>
                            ))}

                            <label>
                                Duration: {page.duration}s
                                <input
                                    type="range"
                                    min="1"
                                    max="30"
                                    step="1"
                                    value={page.duration}
                                    onChange={e => patch({
                                        duration: Number(e.target.value)
                                    })}
                                />
                            </label>

                            <label>
                                Background colour
                                <input
                                    type="color"
                                    value={page.primary}
                                    onChange={e => patch({
                                        primary: e.target.value
                                    })}
                                />
                            </label>

                            <label>
                                Accent colour
                                <input
                                    type="color"
                                    value={page.secondary}
                                    onChange={e => patch({
                                        secondary: e.target.value
                                    })}
                                />
                            </label>
                        </>}
                    </div>
                );
            })}
        </div>
    );
}
