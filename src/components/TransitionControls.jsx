import {useState} from "react";
import {Blend, Layers, Trash2, Play} from "lucide-react";
import "./MotionGallery.css";
import "./TransitionControls.css";

const collection = [
    ["cinematic-dissolve","Cinematic dissolve","Cinematic"],
    ["slow-dissolve","Slow dissolve","Cinematic"],
    ["film-fade","Film fade","Cinematic","fade-black"],
    ["soft-flash","Soft flash","Cinematic","fade-white"],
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
].map(([id,name,category,legacy],index)=>({
    id,name,category,legacy,
    url:`/motion-previews/${String(index+1).padStart(2,"0")}-${id}.mp4`
}));

export default function TransitionControls({
    clips=[],
    selected,
    change,
    seek,
}) {
    const [category,setCategory]=useState("All");
    const [preview,setPreview]=useState(null);

    // TRANSITION_APPLICATION_V3

    const [boundaryId,setBoundaryId]=useState(null);
    const [notice,setNotice]=useState("");

    const selectedIndex=clips.findIndex(
        c=>c.id===selected
    );

    const boundaryIndex=clips.findIndex(
        c=>c.id===boundaryId
    );

    const index=clips.length<2
        ? -1
        : boundaryIndex>=0&&boundaryIndex<clips.length-1
            ? boundaryIndex
            : Math.max(
                0,
                Math.min(selectedIndex,clips.length-2)
            );

    const clip=clips[index];

    const valid=!!clip&&index<clips.length-1;

    const effect=clip?.transition||"none";
    const duration=clip?.transition_duration??0.6;

    function update(patch,all=false){
        if(!valid)return;

        change({
            clips:clips.map((item,i)=>
                i<clips.length-1&&
                (all||item.id===clip.id)
                    ? {...item,...patch}
                    : item
            )
        });
    }

    function goToBoundary(){
        const boundary=clips.slice(0,index+1)
            .reduce((sum,c)=>
                sum+(c.end-c.start)/(c.speed||1),0
            );

        seek(Math.max(0,boundary-duration-0.5));
    }

    return (
        <section className="mg-panel tc-panel">

            <div className="mg-header">
                <Blend size={26}/>
                <div>
                    <h3>AB Motion Collection</h3>
                    <p>
                        {valid
                            ? `Clip ${index+1} → Clip ${index+2}`
                            : "Select a transition slot between clips"}
                    </p>
                </div>
                <span className="mg-count">22</span>
            </div>

            <div className="mg-boundary-selector">
                <label>Apply transition between</label>

                {clips.length<2 ? (
                    <p>
                        Add or split a video clip first.
                        At least two clips are required.
                    </p>
                ) : (
                    <select
                        value={clip?.id||""}
                        onChange={e=>{
                            setBoundaryId(e.target.value);
                            setNotice("");
                        }}
                    >
                        {clips.slice(0,-1).map((item,i)=>(
                            <option
                                key={item.id}
                                value={item.id}
                            >
                                Clip {i+1} → Clip {i+2}
                            </option>
                        ))}
                    </select>
                )}

                {notice&&(
                    <div className="mg-success" role="status">
                        {notice}
                    </div>
                )}
            </div>

            <div className="mg-categories">
                {["All","Cinematic","Motion","Reveal","Creative"]
                    .map(item=>(
                    <button
                        type="button"
                        key={item}
                        className={category===item?"active":""}
                        onClick={()=>setCategory(item)}
                    >
                        {item}
                    </button>
                ))}
            </div>

            <div className="mg-grid">
                {collection.filter(item=>
                    category==="All"||item.category===category
                ).map(item=>(
                    <button
                        type="button"
                        key={item.id}
                        className={
                            "mg-effect "+
                            ((effect===item.id || effect===item.legacy)
                                ?"mg-selected":"")
                        }
                        onClick={()=>setPreview(item)}
                        onMouseEnter={e=>{
                            e.currentTarget.querySelector("video")
                                ?.play().catch(()=>{});
                        }}
                        onMouseLeave={e=>{
                            const v=e.currentTarget.querySelector("video");
                            if(v){
                                v.pause();
                                if(v.readyState>=1)v.currentTime=0;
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
                        <small>
                            {"Ready to apply"}
                        </small>
                    </button>
                ))}
            </div>

            {valid&&<>
                <label className="tc-duration">
                    <span>
                        Duration
                        <strong>{duration.toFixed(1)}s</strong>
                    </span>

                    <input
                        type="range"
                        min="0.1"
                        max="3"
                        step="0.1"
                        value={duration}
                        onChange={e=>update({
                            transition_duration:Number(e.target.value)
                        })}
                    />
                </label>

                <div className="tc-actions">
                    <button
                        type="button"
                        onClick={goToBoundary}
                    >
                        <Play size={16}/>
                        Go to transition
                    </button>

                    <button
                        type="button"
                        onClick={()=>update({
                            transition:effect,
                            transition_duration:duration
                        },true)}
                    >
                        <Layers size={16}/>
                        Apply to all
                    </button>

                    <button
                        type="button"
                        onClick={()=>update({transition:"none"})}
                    >
                        <Trash2 size={16}/>
                        Remove
                    </button>
                </div>
            </>}

            {preview&&(
                <div className="mg-modal">
                    <div className="mg-dialog">
                        <header>
                            <h3>{preview.name}</h3>
                            <button
                                type="button"
                                onClick={()=>setPreview(null)}
                            >
                                Close
                            </button>
                        </header>

                        <video
                            src={preview.url}
                            autoPlay
                            loop
                            muted
                            playsInline
                            controls
                        />

                        <div className="mg-boundary-selector">
                            <label>Transition destination</label>

                            {clips.length>=2 ? (
                                <select
                                    value={clip?.id||""}
                                    onChange={e=>
                                        setBoundaryId(e.target.value)
                                    }
                                >
                                    {clips.slice(0,-1).map((item,i)=>(
                                        <option
                                            key={item.id}
                                            value={item.id}
                                        >
                                            Clip {i+1} → Clip {i+2}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <p>Add at least two clips.</p>
                            )}
                        </div>

                        <button
                            type="button"
                            className="mg-apply"
                            disabled={!valid}
                            onClick={()=>{
                                update({
                                    transition:preview.id,
                                    transition_duration:duration
                                });
                                setNotice(
                                    `${preview.name} applied between `+
                                    `Clip ${index+1} and Clip ${index+2}.`
                                );

                                setPreview(null);
                            }}
                        >
                            Apply transition
                        </button>

                        <p>
                            Professional effect enabled for export.
                            Live timeline preview integration pending.
                        </p>
                    </div>
                </div>
            )}
        </section>
    );
}
