import {useEffect,useRef,useState} from "react";
import {editorAPI} from "../services/api";
import "./CreativeCanvas.css";

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

function Graphic({item}){
    const [url,setUrl]=useState("");

    useEffect(()=>{
        let active=true;
        let timer;

        async function load(){
            try{
                const response=
                    await editorAPI.streamTicket(item.asset_id);

                if(!active)return;

                setUrl(response.data.url);

                timer=setTimeout(
                    load,
                    Math.max(
                        60,
                        response.data.expires_in-120
                    )*1000
                );
            }catch{
                if(active)setUrl("");
            }
        }

        load();

        return ()=>{
            active=false;
            clearTimeout(timer);
        };
    },[item.asset_id]);

    return url?(
        <img src={url} alt="" draggable={false}/>
    ):null;
}

function motion(item,time,duration){
    const start=Number(item.start??0);
    const end=Math.min(
        duration,
        Number(item.end??duration)
    );

    if(
        item.visible===false||
        time<start||
        time>=end||
        end<=start
    ){
        return null;
    }

    const d=Math.min(
        Number(item.animationDuration??.5),
        (end-start)/2
    );

    const enter=clamp(1-(time-start)/d,0,1);
    const leave=clamp((time-end+d)/d,0,1);

    let x=item.x??.5;
    let y=item.y??.5;
    let opacity=item.opacity??1;

    for(const [effect,p,exit] of [
        [item.animation,enter,false],
        [item.exitAnimation,leave,true],
    ]){
        if(effect==="fade")opacity*=1-p;
        if(effect==="slide-left")x-=p;
        if(effect==="slide-right")x+=p;
        if(effect==="slide-up")y+=exit?-p:p;
    }

    return {x,y,opacity};
}

export default function CreativePreview({
    overlays=[],
    width=1920,
    height=1080,
    time=0,
    duration=7200,
    editable=false,
    change,
    pause,
}){
    const canvas=useRef(null);
    const gesture=useRef(null);

    const [selected,setSelected]=useState(-1);
    const [draft,setDraft]=useState(null);

    const layers=draft||overlays;

    useEffect(()=>{
        if(selected>=overlays.length)setSelected(-1);
    },[overlays.length,selected]);

    function begin(e,index,mode){
        if(!editable||!change)return;

        e.preventDefault();
        e.stopPropagation();

        pause?.();

        const rect=canvas.current.getBoundingClientRect();

        if(!rect.width||!rect.height)return;

        setSelected(index);

        const item=overlays[index];

        gesture.current={
            index,mode,rect,
            x:e.clientX,
            y:e.clientY,
            original:overlays,
            item,
        };

        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function move(e){
        const g=gesture.current;
        if(!g)return;

        const dx=(e.clientX-g.x)/g.rect.width;
        const dy=(e.clientY-g.y)/g.rect.height;

        let patch={};

        if(g.mode==="move"){
            patch={
                x:clamp((g.item.x??.5)+dx,0,1),
                y:clamp((g.item.y??.5)+dy,0,1),
            };
        }

        if(g.mode==="resize"){
            patch=g.item.type==="text"
                ?{
                    size:Math.round(clamp(
                        (g.item.size??48)+dx*width,
                        12,300
                    ))
                }
                :{
                    scale:clamp(
                        (g.item.scale??.15)+dx,
                        .02,1
                    )
                };
        }

        if(g.mode==="rotate"){
            patch={
                rotation:Math.round(clamp(
                    (g.item.rotation??0)+dx*360,
                    -180,180
                )),
            };
        }

        g.latest=g.original.map((item,i)=>
            i===g.index?{...item,...patch}:item
        );

        setDraft(g.latest);
    }

    function finish(e){
        e.stopPropagation();

        const g=gesture.current;

        gesture.current=null;
        setDraft(null);

        if(g?.latest)change?.({overlays:g.latest});
    }

    function cancel(){
        gesture.current=null;
        setDraft(null);
    }

    return (
        <div
            ref={canvas}
            className={
                "pe-overlay-layer cc-canvas "+
                (editable?"editing":"")
            }
        >
            {layers.map((item,index)=>{
                const state=motion(item,time,duration);

                if(!state)return null;

                const active=editable&&selected===index;

                const textSize=(item.size??48)/width*100;

                const style={
                    left:`${state.x*100}%`,
                    top:`${state.y*100}%`,
                    opacity:state.opacity,
                    transform:
                        `translate(-50%,-50%) rotate(${item.rotation||0}deg)`,
                    color:item.color||"#FFFFFF",
                    fontSize:`${textSize}cqw`,
                    fontFamily:item.font||"Arial",
                    fontWeight:item.bold===false?400:700,
                    fontStyle:item.italic?"italic":"normal",
                    textAlign:item.alignment||"center",
                    whiteSpace:"pre-wrap",
                    width:item.type==="image"
                        ?`${(item.scale??.15)*100}%`
                        :"max-content",
                    height:item.type==="image"
                        ?`${(item.scale??.15)*100}%`
                        :"auto",
                };

                if(item.type==="text"){
                    const alpha=Math.round(
                        (item.backgroundOpacity??0)*255
                    ).toString(16).padStart(2,"0");

                    style.background=
                        (item.background||"#101D35")+alpha;

                    style.padding=
                        `${item.padding??.25}em`;

                    style.borderRadius=".15em";

                    style.WebkitTextStroke=
                        `${(item.outline??.03)}em ${item.outlineColor||"#000000"}`;

                    style.textShadow=item.shadow
                        ?`${item.shadow}em ${item.shadow}em .03em #0009`
                        :"none";
                }

                return (
                    <div
                        key={index}
                        className={
                            "pe-overlay-item cc-object "+
                            (active?"selected":"")
                        }
                        style={style}
                        onPointerDown={e=>begin(e,index,"move")}
                        onPointerMove={move}
                        onPointerUp={finish}
                        onPointerCancel={cancel}
                    >
                        {item.type==="text"
                            ?item.text
                            :<Graphic item={item}/>}

                        {active&&<>
                            <span className="cc-selection-label">
                                Layer {index+1}
                            </span>

                            <span
                                className="cc-resize"
                                title="Resize"
                                onPointerDown={e=>
                                    begin(e,index,"resize")
                                }
                            />

                            <span
                                className="cc-rotate"
                                title="Rotate"
                                onPointerDown={e=>
                                    begin(e,index,"rotate")
                                }
                            />
                        </>}
                    </div>
                );
            })}
        </div>
    );
}
