import {useEffect, useRef, useState} from "react";

import {
    Captions, Plus, Scissors, Copy, Trash2,
    ZoomIn, ZoomOut, Merge, LocateFixed
} from "lucide-react";

import {
    timelineLayout,
    timelineDuration,
    locateClip,
    formatTime,
} from "../utils/timeline";

import "./SubtitleTimeline.css";

const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const round = n => Math.round(n*1000)/1000;

export default function SubtitleTimeline({
    options,
    assets = [],
    position = 0,
    change,
    seek,
}) {
    const clips = options.clips || [];
    const tracks = options.subtitleTracks || {};
    const audio = options.audio_tracks || [];

    const ids = new Set([
        ...clips.map(c=>c.asset_id),
        ...audio.map(a=>a.asset_id),
    ]);

    const sources = assets.filter(a=>ids.has(a.id));

    const [source,setSource] = useState("");
    const [selected,setSelected] = useState(-1);
    const [zoom,setZoom] = useState(1);
    const [follow,setFollow] = useState(true);
    const [draft,setDraft] = useState(null);
    const [message,setMessage] = useState("");

    const trackRef = useRef(null);
    const scrollRef = useRef(null);
    const dragRef = useRef(null);

    const sourceId = sources.some(a=>a.id===source)
        ? source : sources[0]?.id || "";

    const asset = sources.find(a=>a.id===sourceId);
    const duration = Number(asset?.duration || 0);

    const cues = tracks[sourceId] || [];
    const visible = draft || cues;
    const current = visible[selected];

    const speed = Number(options.speed || 1);
    const intro = options.intro?.enabled
        ? Number(options.intro.duration || 5) : 0;

    const layout = timelineLayout(clips);
    const total = timelineDuration(clips);

    const activeClip = locateClip(clips,position);

    const audioTrack = audio.find(
        a=>a.asset_id===sourceId
    );

    let sourcePosition = null;

    if(asset?.asset_type==="video"){
        if(activeClip?.asset_id===sourceId){
            sourcePosition = activeClip.sourceTime;
        }
    } else if(audioTrack && duration>0){
        const elapsed = position/speed + intro
            - Number(audioTrack.offset || 0);

        const start = Number(audioTrack.source_start || 0);
        const limit = audioTrack.play_duration ?? Infinity;

        if(elapsed>=0 && elapsed<limit){
            const t = elapsed+start;

            if(audioTrack.loop){
                sourcePosition = t%duration;
            } else if(t<=duration){
                sourcePosition = t;
            }
        }
    }

    useEffect(()=>{
        setSelected(-1);
        setDraft(null);
        dragRef.current=null;
        setMessage("");
    },[sourceId]);

    useEffect(()=>{
        if(!follow || sourcePosition===null || !duration)
            return;

        const scroller = scrollRef.current;
        const track = trackRef.current;

        if(!scroller || !track) return;

        const x = sourcePosition/duration*track.offsetWidth;

        if(
            x<scroller.scrollLeft ||
            x>scroller.scrollLeft+scroller.clientWidth-30
        ){
            scroller.scrollLeft=Math.max(
                0,x-scroller.clientWidth*.3
            );
        }
    },[sourcePosition,follow,duration,zoom]);

    function commit(next){
        if(!sourceId) return;

        if(next.length>20000){
            setMessage("Caption limit reached.");
            return;
        }

        if(next.some(c=>
            !Number.isFinite(c.start) ||
            !Number.isFinite(c.end) ||
            c.start<0 ||
            c.end<=c.start ||
            c.end>duration+.001 ||
            !c.text?.trim() ||
            c.text.length>2000
        )){
            setMessage("Check caption text and timing.");
            return;
        }

        change({
            subtitleTracks:{
                ...tracks,
                [sourceId]:next.map(c=>({
                    start:c.start,
                    end:c.end,
                    text:c.text,
                })),
            },
        });

        setMessage("");
    }

    function seekSource(time){
        if(asset?.asset_type==="video"){
            const matches=layout.filter(c=>
                c.asset_id===sourceId &&
                time>=c.start && time<c.end
            );

            const clip=matches.find(
                c=>c.id===activeClip?.id
            ) || matches[0];

            if(clip){
                seek(
                    clip.timelineStart+
                    (time-clip.start)/clip.speed
                );
                setMessage("");
            } else {
                setMessage(
                    "This source time is outside the current video sequence."
                );
            }

        } else if(audioTrack){
            const start=Number(audioTrack.source_start||0);
            let elapsed=time-start;

            if(audioTrack.loop && duration>0){
                elapsed=((elapsed%duration)+duration)%duration;
            }

            const target=(
                Number(audioTrack.offset||0)
                +elapsed-intro
            )*speed;

            if(
                elapsed<0 ||
                elapsed>=(audioTrack.play_duration??Infinity) ||
                target<0 ||
                target>=total
            ){
                setMessage(
                    "This caption is outside the playable main sequence."
                );
                return;
            }

            seek(target);
            setMessage("");
        }
    }

    function update(index,patch){
        commit(cues.map((c,i)=>
            i===index?{...c,...patch}:c
        ));
    }

    function add(){
        if(duration<.05) return;

        const start=round(clamp(
            sourcePosition??0,0,duration-.05
        ));

        const end=Math.min(duration,start+3);

        commit([
            ...cues,
            {start,end,text:"New caption"},
        ]);

        setSelected(cues.length);
    }

    function remove(){
        if(!current) return;

        commit(cues.filter((_,i)=>i!==selected));
        setSelected(-1);
    }

    function duplicate(){
        if(!current) return;

        const length=current.end-current.start;
        const start=current.end;
        const end=Math.min(duration,start+length);

        if(end-start<.05){
            setMessage("No remaining source time for duplication.");
            return;
        }

        commit([
            ...cues,
            {start,end,text:current.text},
        ]);

        setSelected(cues.length);
    }

    function split(){
        if(!current) return;

        const time=sourcePosition;

        if(
            time===null ||
            time<=current.start+.025 ||
            time>=current.end-.025
        ){
            setMessage("Move the playhead inside the selected caption.");
            return;
        }

        const words=current.text.trim().split(/\s+/);

        if(words.length<2){
            setMessage("At least two words are required to split text.");
            return;
        }

        const ratio=(time-current.start)
            /(current.end-current.start);

        const index=clamp(
            Math.round(words.length*ratio),
            1,words.length-1
        );

        commit(cues.flatMap((c,i)=>
            i!==selected?[c]:[
                {
                    start:c.start,
                    end:round(time),
                    text:words.slice(0,index).join(" "),
                },
                {
                    start:round(time),
                    end:c.end,
                    text:words.slice(index).join(" "),
                },
            ]
        ));
    }

    function merge(){
        if(!current) return;

        const next=cues
            .map((c,i)=>({...c,index:i}))
            .filter(c=>
                c.index!==selected &&
                c.start>=current.start
            )
            .sort((a,b)=>a.start-b.start)[0];

        if(!next){
            setMessage("No following caption to merge.");
            return;
        }

        const merged={
            start:current.start,
            end:Math.max(current.end,next.end),
            text:current.text+" "+next.text,
        };

        if(merged.text.length>2000){
            setMessage("Merged caption is too long.");
            return;
        }

        commit(cues.flatMap((c,i)=>
            i===next.index?[]:
            i===selected?[merged]:[c]
        ));

        setSelected(-1);
    }

    function startDrag(e,index,edge){
        e.stopPropagation();
        e.preventDefault();

        const width=trackRef.current
            ?.getBoundingClientRect().width;

        if(!width || !duration) return;

        setSelected(index);

        dragRef.current={
            index,
            edge,
            x:e.clientX,
            width,
            original:cues,
            moved:false,
        };

        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function moveDrag(e){
        const d=dragRef.current;
        if(!d) return;

        const pixels=e.clientX-d.x;

        if(Math.abs(pixels)<3 && !d.moved) return;

        d.moved=true;

        const delta=pixels/d.width*duration;

        const next=d.original.map((c,i)=>{
            if(i!==d.index) return c;

            const length=c.end-c.start;
            const minimum=Math.min(.05,length);

            if(d.edge==="start"){
                return {
                    ...c,
                    start:round(clamp(
                        c.start+delta,0,c.end-minimum
                    )),
                };
            }

            if(d.edge==="end"){
                return {
                    ...c,
                    end:round(clamp(
                        c.end+delta,c.start+minimum,duration
                    )),
                };
            }

            const start=clamp(
                c.start+delta,0,
                Math.max(0,duration-length)
            );

            return {
                ...c,
                start:round(start),
                end:round(start+length),
            };
        });

        d.latest=next;
        setDraft(next);
    }

    function finishDrag(e){
        e.stopPropagation();

        const d=dragRef.current;

        dragRef.current=null;
        setDraft(null);

        if(d?.latest){
            commit(d.latest);
        } else if(d){
            seekSource(d.original[d.index].start);
        }
    }

    function cancelDrag(){
        dragRef.current=null;
        setDraft(null);
    }

    if(!asset) return null;

    return (
        <section className="st-panel">
            <header className="st-header">
                <div className="st-heading">
                    <Captions size={25}/>
                    <div>
                        <small>AB TECH MEDIA STUDIO</small>
                        <h3>Subtitle timeline</h3>
                    </div>
                </div>
                <span className="st-count">
                    {cues.length} captions
                </span>
            </header>

            <div className="st-source">
                <label>
                    Caption source
                    <select
                        value={sourceId}
                        onChange={e=>setSource(e.target.value)}
                    >
                        {sources.map(a=>(
                            <option key={a.id} value={a.id}>
                                {a.asset_type==="audio"
                                    ?"Audio: ":"Video: "}
                                {a.title}
                            </option>
                        ))}
                    </select>
                </label>

                <div className="st-clock">
                    <small>SOURCE POSITION</small>
                    <strong>
                        {sourcePosition===null
                            ?"--:--"
                            :formatTime(sourcePosition)}
                        {" / "}
                        {formatTime(duration)}
                    </strong>
                </div>
            </div>

            <div className="st-toolbar">
                <button onClick={add}>
                    <Plus size={15}/> Add
                </button>
                <button disabled={!current} onClick={split}>
                    <Scissors size={15}/> Split
                </button>
                <button disabled={!current} onClick={merge}>
                    <Merge size={15}/> Merge
                </button>
                <button disabled={!current} onClick={duplicate}>
                    <Copy size={15}/> Duplicate
                </button>
                <button disabled={!current} onClick={remove}>
                    <Trash2 size={15}/> Delete
                </button>

                <div className="st-spacer"/>

                <button
                    title="Follow playhead"
                    aria-pressed={follow}
                    className={follow?"active":""}
                    onClick={()=>setFollow(v=>!v)}
                >
                    <LocateFixed size={16}/>
                </button>

                <button
                    title="Zoom out"
                    onClick={()=>setZoom(v=>Math.max(1,v/1.5))}
                >
                    <ZoomOut size={16}/>
                </button>

                <span>{Math.round(zoom*100)}%</span>

                <button
                    title="Zoom in"
                    onClick={()=>setZoom(v=>Math.min(100,v*1.5))}
                >
                    <ZoomIn size={16}/>
                </button>
            </div>

            <div className="st-scroll" ref={scrollRef}>
                <div style={{width:`${zoom*100}%`}}>
                    <div
                        className="st-ruler"
                        onPointerDown={e=>{
                            const r=e.currentTarget
                                .getBoundingClientRect();

                            seekSource(clamp(
                                (e.clientX-r.left)
                                /r.width*duration,
                                0,duration
                            ));
                        }}
                    >
                        {Array.from({length:11},(_,i)=>(
                            <span key={i}>
                                {formatTime(duration*i/10)}
                            </span>
                        ))}
                    </div>

                    <div
                        className="st-track"
                        ref={trackRef}
                    >
                        {!visible.length && (
                            <div className="st-empty">
                                Generate subtitles or add a caption
                                to begin editing.
                            </div>
                        )}

                        {visible.map((c,i)=>(
                            <div
                                key={i}
                                role="button"
                                tabIndex={0}
                                aria-label={c.text}
                                className={
                                    "st-caption "+
                                    (i===selected?"selected":"")
                                }
                                title={`${c.start.toFixed(2)}s – ${c.end.toFixed(2)}s: ${c.text}`}
                                style={{
                                    left:`${c.start/duration*100}%`,
                                    width:`${(c.end-c.start)/duration*100}%`,
                                }}
                                onPointerDown={e=>startDrag(e,i,"move")}
                                onPointerMove={moveDrag}
                                onPointerUp={finishDrag}
                                onPointerCancel={cancelDrag}
                                onKeyDown={e=>{
                                    if(e.key==="Enter"||e.key===" "){
                                        e.preventDefault();
                                        setSelected(i);
                                        seekSource(c.start);
                                    }
                                }}
                            >
                                {["start","end"].map(edge=>(
                                    <span
                                        key={edge}
                                        className={`st-handle ${edge}`}
                                        onPointerDown={e=>startDrag(e,i,edge)}
                                        onPointerMove={e=>{
                                            e.stopPropagation();
                                            moveDrag(e);
                                        }}
                                        onPointerUp={finishDrag}
                                        onPointerCancel={cancelDrag}
                                    />
                                ))}
                                <strong>{c.text}</strong>
                            </div>
                        ))}

                        {sourcePosition!==null && duration>0 && (
                            <div
                                className="st-playhead"
                                style={{
                                    left:`${sourcePosition/duration*100}%`,
                                }}
                            />
                        )}
                    </div>
                </div>
            </div>

            {current && (
                <div className="st-inspector">
                    <label className="st-text">
                        Caption text
                        <textarea
                            key={`${sourceId}:${selected}:${current.text}`}
                            defaultValue={current.text}
                            maxLength={2000}
                            onBlur={e=>{
                                if(e.target.value!==current.text){
                                    update(selected,{
                                        text:e.target.value.trim(),
                                    });
                                }
                            }}
                        />
                    </label>

                    {["start","end"].map(key=>(
                        <label key={key}>
                            {key==="start"?"Start (s)":"End (s)"}
                            <input
                                key={`${sourceId}:${selected}:${key}:${current[key]}`}
                                type="number"
                                min="0"
                                max={duration}
                                step=".01"
                                defaultValue={current[key]}
                                onBlur={e=>{
                                    const value=Number(e.target.value);
                                    if(value!==current[key]){
                                        update(selected,{[key]:value});
                                    }
                                }}
                            />
                        </label>
                    ))}

                    <button
                        onClick={()=>seekSource(current.start)}
                    >
                        <LocateFixed size={16}/> Seek
                    </button>
                </div>
            )}

            {message && (
                <div className="st-message">{message}</div>
            )}

            <footer>
                Drag caption blocks to move them.
                Drag either edge to resize.
                Text and timestamp changes save when you leave the field.
                Source edits apply wherever that media is reused.
            </footer>
        </section>
    );
}
