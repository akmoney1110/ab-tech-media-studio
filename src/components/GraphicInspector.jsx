import {Copy, ArrowUp, ArrowDown, Eye, EyeOff}
    from "lucide-react";

import "./CreativeCanvas.css";

const animations = [
    ["none", "None"],
    ["fade", "Fade"],
    ["slide-left", "Slide left"],
    ["slide-right", "Slide right"],
    ["slide-up", "Slide up"],
];

export default function GraphicInspector({
    item,
    index,
    overlays,
    change,
    duration = 0,
    position = 0,
}) {
    function update(patch){
        change({
            overlays:overlays.map((layer,i)=>
                i===index?{...layer,...patch}:layer
            ),
        });
    }

    function move(direction){
        const next=[...overlays];
        const target=index+direction;

        if(target<0||target>=next.length)return;

        [next[index],next[target]]=[
            next[target],next[index]
        ];

        change({overlays:next});
    }

    function range(key,label,min,max,step,fallback){
        return (
            <label key={key}>
                <span>
                    {label}
                    <strong>
                        {Number(item[key]??fallback).toFixed(2)}
                    </strong>
                </span>
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={item[key]??fallback}
                    onChange={e=>update({
                        [key]:Number(e.target.value)
                    })}
                />
            </label>
        );
    }

    function color(key,label,fallback){
        return (
            <label key={key} className="cc-color">
                {label}
                <input
                    type="color"
                    value={item[key]||fallback}
                    onChange={e=>update({
                        [key]:e.target.value
                    })}
                />
            </label>
        );
    }

    return (
        <div className="cc-inspector">
            <div className="cc-actions">
                <button
                    title="Toggle visibility"
                    onClick={()=>update({
                        visible:item.visible===false
                    })}
                >
                    {item.visible===false
                        ?<EyeOff size={16}/>
                        :<Eye size={16}/>}
                </button>

                <button
                    title="Bring forward"
                    disabled={index===overlays.length-1}
                    onClick={()=>move(1)}
                >
                    <ArrowUp size={16}/>
                </button>

                <button
                    title="Send backward"
                    disabled={index===0}
                    onClick={()=>move(-1)}
                >
                    <ArrowDown size={16}/>
                </button>

                <button
                    title="Duplicate layer"
                    disabled={overlays.length>=20}
                    onClick={()=>change({
                        overlays:[
                            ...overlays,
                            {
                                ...item,
                                x:Math.min(1,item.x+.03),
                                y:Math.min(1,item.y+.03),
                            },
                        ],
                    })}
                >
                    <Copy size={16}/>
                </button>
            </div>

            <details open>
                <summary>Transform</summary>
                {range(
                    "rotation","Rotation",
                    -180,180,1,0
                )}
            </details>

            {item.type==="text"&&(
                <details open>
                    <summary>Typography & appearance</summary>

                    <label>
                        Font family
                        <select
                            value={item.font||"Arial"}
                            onChange={e=>update({
                                font:e.target.value
                            })}
                        >
                            {[
                                "Arial","Verdana",
                                "Georgia","Courier New"
                            ].map(font=>(
                                <option key={font}>
                                    {font}
                                </option>
                            ))}
                        </select>
                    </label>

                    <div className="cc-actions">
                        <button
                            className={item.bold!==false?"active":""}
                            onClick={()=>update({
                                bold:item.bold===false
                            })}
                        >
                            <b>B</b>
                        </button>

                        <button
                            className={item.italic?"active":""}
                            onClick={()=>update({
                                italic:!item.italic
                            })}
                        >
                            <i>I</i>
                        </button>

                        {["left","center","right"].map(a=>(
                            <button
                                key={a}
                                className={
                                    (item.alignment||"center")===a
                                        ?"active":""
                                }
                                onClick={()=>update({
                                    alignment:a
                                })}
                            >
                                {a}
                            </button>
                        ))}
                    </div>

                    {color(
                        "background","Background",
                        "#101D35"
                    )}

                    {range(
                        "backgroundOpacity",
                        "Background opacity",0,1,.01,0
                    )}

                    {range(
                        "padding","Padding",0,1,.05,.25
                    )}

                    {color(
                        "outlineColor","Outline colour",
                        "#000000"
                    )}

                    {range(
                        "outline","Outline",
                        0,.15,.01,.03
                    )}

                    {range(
                        "shadow","Shadow",0,.2,.01,0
                    )}
                </details>
            )}

            <details open>
                <summary>Visibility & timing</summary>

                <label>
                    Start time (seconds)
                    <input
                        type="number"
                        min="0"
                        max={duration}
                        step=".1"
                        value={item.start??0}
                        onChange={e=>update({
                            start:Math.max(
                                0,Number(e.target.value)
                            )
                        })}
                    />
                </label>

                <button onClick={()=>update({
                    start:Math.round(position*100)/100
                })}>
                    Start at playhead
                </button>

                <label>
                    End time (seconds)
                    <input
                        type="number"
                        min="0"
                        max={duration}
                        step=".1"
                        value={item.end??duration}
                        onChange={e=>update({
                            end:Number(e.target.value)
                        })}
                    />
                </label>

                <button onClick={()=>update({end:null})}>
                    Continue to end of video
                </button>

                {item.end!=null&&item.end<=(item.start??0)&&(
                    <small className="cc-error">
                        End must follow start.
                    </small>
                )}
            </details>

            <details open>
                <summary>Motion effects</summary>

                {[
                    ["animation","Entrance"],
                    ["exitAnimation","Exit"],
                ].map(([key,label])=>(
                    <label key={key}>
                        {label}
                        <select
                            value={item[key]||"none"}
                            onChange={e=>update({
                                [key]:e.target.value
                            })}
                        >
                            {animations.map(([v,t])=>(
                                <option key={v} value={v}>
                                    {t}
                                </option>
                            ))}
                        </select>
                    </label>
                ))}

                {range(
                    "animationDuration",
                    "Animation duration",
                    .1,5,.1,.5
                )}
            </details>
        </div>
    );
}
