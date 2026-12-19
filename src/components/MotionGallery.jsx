import { useState } from "react";
import { Blend, Play, X } from "lucide-react";
import "./MotionGallery.css";

const effects = [
    ["cinematic-dissolve","Cinematic dissolve","Cinematic"],
    ["slow-dissolve","Slow dissolve","Cinematic"],
    ["film-fade","Film fade","Cinematic"],
    ["soft-flash","Soft flash","Cinematic"],
    ["focus-shift","Focus shift","Cinematic"],
    ["push-left","Push left","Motion"],
    ["push-right","Push right","Motion"],
    ["push-up","Push up","Motion"],
    ["push-down","Push down","Motion"],
    ["smooth-left","Smooth left","Motion"],
    ["smooth-right","Smooth right","Motion"],
    ["smooth-up","Smooth up","Motion"],
    ["smooth-down","Smooth down","Motion"],
    ["cinematic-zoom","Cinematic zoom","Creative"],
    ["cover-left","Cover left","Reveal"],
    ["cover-right","Cover right","Reveal"],
    ["reveal-left","Reveal left","Reveal"],
    ["reveal-right","Reveal right","Reveal"],
    ["diagonal-sweep","Diagonal sweep","Creative"],
    ["circular-reveal","Circular reveal","Creative"],
    ["horizontal-opening","Horizontal opening","Reveal"],
    ["vertical-opening","Vertical opening","Reveal"],
].map(([id,name,category],index)=>({
    id,name,category,
    url:`/motion-previews/${
        String(index+1).padStart(2,"0")
    }-${id}.mp4`,
}));

export default function MotionGallery(){

    const [category,setCategory]=useState("All");
    const [selected,setSelected]=useState(null);

    const categories=[
        "All","Cinematic","Motion","Reveal","Creative"
    ];

    return (
        <section className="mg-panel">

            <header className="mg-header">
                <Blend size={25}/>
                <div>
                    <h3>AB Motion Collection</h3>
                    <p>22 professional video transitions</p>
                </div>
                <span className="mg-count">22</span>
            </header>

            <div className="mg-categories">
                {categories.map(item=>(
                    <button
                        key={item}
                        className={category===item?"active":""}
                        onClick={()=>setCategory(item)}
                    >
                        {item}
                    </button>
                ))}
            </div>

            <div className="mg-grid">
                {effects.filter(item=>
                    category==="All"||
                    item.category===category
                ).map(item=>(
                    <button
                        key={item.id}
                        className="mg-effect"
                        onClick={()=>setSelected(item)}
                        onMouseEnter={event=>{
                            event.currentTarget
                                .querySelector("video")
                                ?.play().catch(()=>{});
                        }}
                        onMouseLeave={event=>{
                            const video=event.currentTarget
                                .querySelector("video");

                            if(video){
                                video.pause();
                                video.currentTime=0;
                            }
                        }}
                    >
                        <div className="mg-thumbnail">
                            <video
                                src={item.url}
                                muted
                                loop
                                playsInline
                                preload="metadata"
                            />
                            <span className="mg-play">
                                <Play size={15}/>
                            </span>
                        </div>

                        <strong>{item.name}</strong>
                        <small>{item.category}</small>
                    </button>
                ))}
            </div>

            <p className="mg-note">
                Hover to preview an effect.
                Click to watch a larger demonstration.
                Timeline application is not connected yet.
            </p>

            {selected&&(
                <div className="mg-modal">
                    <div className="mg-dialog">

                        <header>
                            <div>
                                <h3>{selected.name}</h3>
                                <small>
                                    {selected.category}
                                    {" · 30 FPS"}
                                </small>
                            </div>

                            <button
                                onClick={()=>setSelected(null)}
                                aria-label="Close preview"
                            >
                                <X size={22}/>
                            </button>
                        </header>

                        <video
                            key={selected.id}
                            src={selected.url}
                            autoPlay
                            muted
                            loop
                            controls
                            playsInline
                        />

                        <p>
                            Professional transition demonstration
                        </p>

                    </div>
                </div>
            )}

        </section>
    );
}
