import {Layers,Eye,EyeOff} from "lucide-react";
import "./CreativeCanvas.css";

export default function GraphicsTimeline({
    options,
    duration,
    position,
    seek,
    change,
}){
    const overlays=options.overlays||[];
    const speed=options.speed||1;
    const total=duration/speed;
    const current=position/speed;

    if(!overlays.length||!total)return null;

    return (
        <section className="cc-timeline">
            <header>
                <Layers size={22}/>
                <div>
                    <small>CREATIVE CANVAS</small>
                    <h3>Graphics timeline</h3>
                </div>
                <span>{overlays.length} layers</span>
            </header>

            <div className="cc-time-ruler">
                {Array.from({length:6},(_,i)=>(
                    <span key={i}>
                        {(total*i/5).toFixed(1)}s
                    </span>
                ))}
            </div>

            {overlays.map((item,index)=>{
                const start=Math.min(
                    total,item.start??0
                );

                const end=Math.min(
                    total,item.end??total
                );

                return (
                    <div className="cc-track-row" key={index}>
                        <div className="cc-track-name">
                            <button
                                title="Toggle layer"
                                onClick={()=>change({
                                    overlays:overlays.map((a,i)=>
                                        i===index
                                            ?{
                                                ...a,
                                                visible:a.visible===false
                                            }
                                            :a
                                    ),
                                })}
                            >
                                {item.visible===false
                                    ?<EyeOff size={15}/>
                                    :<Eye size={15}/>}
                            </button>

                            <span>
                                {item.type==="text"
                                    ?item.text
                                    :`Image ${index+1}`}
                            </span>
                        </div>

                        <div
                            className="cc-track"
                            onClick={e=>{
                                const r=e.currentTarget
                                    .getBoundingClientRect();

                                seek(
                                    (e.clientX-r.left)
                                    /r.width*duration
                                );
                            }}
                        >
                            <button
                                className={
                                    "cc-block "+
                                    (item.visible===false?"hidden":"")
                                }
                                style={{
                                    left:`${start/total*100}%`,
                                    width:`${Math.max(0,end-start)/total*100}%`,
                                }}
                                onClick={e=>{
                                    e.stopPropagation();
                                    seek(start*speed);
                                }}
                                title={`${start.toFixed(2)}s – ${end.toFixed(2)}s`}
                            >
                                {item.type==="text"
                                    ?item.text
                                    :"Image overlay"}
                            </button>

                            <span
                                className="cc-playhead"
                                style={{
                                    left:`${current/total*100}%`
                                }}
                            />
                        </div>
                    </div>
                );
            })}

            <small>
                Graphics timing uses the edited main video,
                excluding opening and closing pages.
            </small>
        </section>
    );
}
