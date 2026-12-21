import "./LiveMotion.css";
import {
    paintMotion,
    motionEffects
} from "../utils/liveMotion";

import {
    useEffect,
    useRef,
    useState,
    forwardRef,
    useImperativeHandle,
} from "react";

import {
    Play, Pause, SkipBack, SkipForward,
    Maximize, RefreshCw
} from "lucide-react";

import { editorAPI } from "../services/api";
import { SubtitlePreview } from "./SubtitleStudio";
import CreativePreview from "./CreativePreview";
import useAudioPreview from "../hooks/useAudioPreview";

import {
    timelineLayout,
    timelineDuration,
    formatTime,
} from "../utils/timeline";

const clamp = (n,a,b) => Math.max(a,Math.min(b,n));

const SequencePlayer = forwardRef(function SequencePlayer({
    clips = [],
    position = 0,
    onPosition,
    assets = [],
    options = {},
    creativeEditing = false,
    change,
}, ref) {

    const players = useRef([null,null]);
    const screen = useRef(null);
    const curtain = useRef(null);

    // LIVE_MOTION_COMPOSITOR_V1
    const motionCanvas = useRef(null);


    const slots = useRef([null,null]);
    const tickets = useRef(new Map());

    const active = useRef(0);
    const generation = useRef(0);
    const desired = useRef(0);
    const running = useRef(false);
    const switching = useRef(false);

    // INTELLIGENT_SEEK_V1

    const seekTimer = useRef(null);
    const resumeAfterSeek = useRef(false);
    const seekPending = useRef(false);

    const [activeSlot,setActiveSlot] = useState(0);
    const [playing,setPlaying] = useState(false);
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState("");

    const latest = useRef({});
    latest.current = {
        clips,options,onPosition
    };

    const total = timelineDuration(clips);

    const signature = JSON.stringify(
        clips.map(c => [
            c.id,c.asset_id,c.start,c.end,c.speed
        ])
    );

    const {audioError} = useAudioPreview({
        tracks: options.audio_tracks || [],
        position,
        playing: playing && !loading,
        duration: total,
        speed: options.speed || 1,
        introDuration: options.intro?.enabled
            ? options.intro.duration : 0,
    });

    function setRunning(value) {
        running.current = value;
        setPlaying(value);
    }

    function pause() {
        players.current.forEach(p => p?.pause());
        setRunning(false);
    }

    async function ticket(assetId) {
        const cached = tickets.current.get(assetId);

        if(cached && cached.expires > Date.now()){
            return cached.promise;
        }

        const promise = editorAPI.streamTicket(assetId)
            .then(response => response.data.url)
            .catch(error => {
                tickets.current.delete(assetId);
                throw error;
            });

        tickets.current.set(assetId,{
            promise,
            expires: Date.now()+25*60*1000,
        });

        return promise;
    }

    function waitFor(player,events,condition,timeout=15000){
        return new Promise((resolve,reject)=>{
            let timer;

            function clean(){
                clearTimeout(timer);
                events.forEach(e =>
                    player.removeEventListener(e,check)
                );
                player.removeEventListener("error",fail);
            }

            function check(){
                if(condition()){
                    clean();
                    resolve();
                }
            }

            function fail(){
                clean();
                reject(new Error(
                    "Media could not be decoded or loaded."
                ));
            }

            events.forEach(e =>
                player.addEventListener(e,check)
            );

            player.addEventListener("error",fail);

            timer=setTimeout(()=>{
                clean();
                reject(new Error("Video loading timed out."));
            },timeout);

            check();
        });
    }

    function configure(player,clip){
        const o=latest.current.options;

        player.playbackRate=
            (clip.speed||1)*(o.speed||1);

        player.volume=clamp(
            (clip.volume??1)*
            (o.volume??1)*
            (o.original_volume??1),
            0,1
        );

        player.muted=!!(clip.mute||o.mute);
    }

    async function prepare(index,clip,time){
        const player=players.current[index];

        if(!player)throw new Error("Player unavailable.");

        const key=clip.id;
        const record={
            key,
            clip,
            promise:null,
        };

        slots.current[index]=record;

        record.promise=(async()=>{
            const url=await ticket(clip.asset_id);

            if(slots.current[index]!==record){
                throw new Error("Preview request replaced.");
            }

            player.pause();

            if(player.getAttribute("src")!==url){
                player.src=url;
                player.load();
            }

            await waitFor(
                player,
                ["loadedmetadata","loadeddata","canplay"],
                ()=>player.readyState>=1
            );

            if(slots.current[index]!==record){
                throw new Error("Preview request replaced.");
            }

            const target=clamp(
                time,
                0,
                Math.max(0,player.duration-.001)
            );

            if(Math.abs(player.currentTime-target)>.015){
                player.currentTime=target;
            }

            await waitFor(
                player,
                ["seeked","loadeddata","canplay","progress"],
                ()=>player.readyState>=2&&!player.seeking
            );

            if(slots.current[index]!==record){
                throw new Error("Preview request replaced.");
            }

            configure(player,clip);
        })();

        await record.promise;
        return record;
    }

    function preloadNext(clip){

        if(seekPending.current || switching.current)return;

        const layout=timelineLayout(latest.current.clips);
        const index=layout.findIndex(c=>c.id===clip.id);
        const next=layout[index+1];

        if(!next)return;

        prepare(1-active.current,next,next.start)
            .catch(()=>{});
    }

    async function openAt(value,autoplay=false){
        const layout=timelineLayout(latest.current.clips);
        const length=timelineDuration(latest.current.clips);

        if(!length)return;

        const target=clamp(value,0,length-.001);

        const clip=layout.find(c=>
            target>=c.timelineStart &&
            target<c.timelineEnd
        );

        if(!clip)return;

        const request=++generation.current;

        switching.current=true;
        desired.current=target;

        players.current.forEach(p=>p?.pause());

        setRunning(false);
        setLoading(true);
        setError("");

        const index=
            slots.current[active.current]?.key===clip.id
                ? active.current
                : 1-active.current;

        try{
            await prepare(
                index,
                clip,
                clip.start+
                (target-clip.timelineStart)*clip.speed
            );

            if(request!==generation.current)return;

            active.current=index;
            setActiveSlot(index);

            latest.current.onPosition(target);

            switching.current=false;
            setLoading(false);

            if(autoplay){
                await players.current[index].play();

                if(request!==generation.current)return;

                setRunning(true);
            }

            preloadNext(clip);

        }catch(e){
            if(request!==generation.current)return;

            if(e.message==="Preview request replaced."){
                switching.current=false;
                setLoading(false);
                return;
            }

            switching.current=false;
            setLoading(false);
            setRunning(false);
            setError(e.message||"Unable to load video.");
        }
    }

    function seekSmoothly(value){

        if(!seekPending.current){
            resumeAfterSeek.current=running.current;
        }

        seekPending.current=true;
        switching.current=true;

        generation.current++;
        slots.current=[null,null];

        clearTimeout(seekTimer.current);

        players.current.forEach(p=>p?.pause());

        setRunning(false);
        setError("");
        setLoading(false);

        desired.current=value;

        latest.current.onPosition(value);

        seekTimer.current=setTimeout(()=>{

            const autoplay=resumeAfterSeek.current;

            seekPending.current=false;

            openAt(desired.current,autoplay);

        },100);
    }

    useImperativeHandle(ref,()=>({
        seek:seekSmoothly,
        pause:()=>{
            clearTimeout(seekTimer.current);
            seekPending.current=false;
            resumeAfterSeek.current=false;
            generation.current++;
            switching.current=false;
            setLoading(false);
            pause();
        },
        currentTime:()=>desired.current,
    }));

    useEffect(()=>{

        clearTimeout(seekTimer.current);
        seekPending.current=false;

        if(!clips.length){
            pause();
            return;
        }

        openAt(
            Math.min(position,Math.max(0,total-.001)),
            false
        );

        return ()=>{
            clearTimeout(seekTimer.current);
            seekPending.current=false;
            generation.current++;
            slots.current=[null,null];
            players.current.forEach(p=>p?.pause());
        };
    },[signature]);

    useEffect(()=>{
        const record=slots.current[active.current];
        const player=players.current[active.current];

        if(record&&player){
            const clip=latest.current.clips.find(
                c=>c.id===record.key
            );

            if(clip)configure(player,clip);
        }
    },[
        options.speed,
        options.volume,
        options.original_volume,
        options.mute,
        JSON.stringify(clips.map(c=>[
            c.volume,c.mute
        ])),
    ]);

    async function advance(){
        if(switching.current||!running.current)return;

        const layout=timelineLayout(latest.current.clips);
        const record=slots.current[active.current];

        const index=layout.findIndex(
            c=>c.id===record?.key
        );

        if(index<0)return;

        const next=layout[index+1];

        if(!next){
            pause();
            desired.current=timelineDuration(
                latest.current.clips
            );

            latest.current.onPosition(desired.current);
            return;
        }

        const standby=1-active.current;
        const player=players.current[standby];

        if(
            slots.current[standby]?.key===next.id &&
            player?.readyState>=2 &&
            !player.seeking &&
            Math.abs(player.currentTime-next.start)<.08
        ){
            switching.current=true;

            try{
                configure(player,next);

                await player.play();

                players.current[active.current]?.pause();

                active.current=standby;
                setActiveSlot(standby);

                desired.current=next.timelineStart;
                latest.current.onPosition(desired.current);

                switching.current=false;

                preloadNext(next);
            }catch{
                switching.current=false;
                openAt(next.timelineStart,true);
            }

        }else{
            openAt(next.timelineStart,true);
        }
    }

    useEffect(()=>{
        let frame;
        let lastUpdate=0;

        function tick(now){
            const player=players.current[active.current];

            const layout=timelineLayout(
                latest.current.clips
            );

            const record=slots.current[active.current];

            const index=layout.findIndex(
                c=>c.id===record?.key
            );

            const clip=layout[index];

            if(player&&clip&&!switching.current){

                const t=clamp(
                    clip.timelineStart+
                    (player.currentTime-clip.start)/clip.speed,
                    clip.timelineStart,
                    clip.timelineEnd
                );

                desired.current=t;

                if(running.current&&now-lastUpdate>40){
                    latest.current.onPosition(t);
                    lastUpdate=now;
                }

                // LIVE PROFESSIONAL MOTION PREVIEW

                const nextClip=layout[index+1];

                const standbyIndex=1-active.current;
                const standbyPlayer=players.current[standbyIndex];

                let motionVisible=false;

                if(
                    nextClip &&
                    motionEffects.has(clip.transition) &&
                    slots.current[standbyIndex]?.key===nextClip.id
                ){
                    const half=Math.floor(
                        Math.min(
                            (clip.transition_duration??.6)/2,
                            clip.duration/2,
                            nextClip.duration/2
                        )*30
                    )/30;

                    const remaining=clip.timelineEnd-t;

                    if(half>=.1 && remaining<=half){
                        const progress=clamp(
                            1-remaining/half,0,1
                        );

                        motionVisible=paintMotion(
                            motionCanvas.current,
                            player,
                            standbyPlayer,
                            clip.transition,
                            progress
                        );
                    }
                }

                if(!motionVisible && motionCanvas.current){
                    motionCanvas.current.style.opacity="0";
                }

                // Duration-preserving transition preview.

                let opacity=0;
                let color="#000000";
                let blur=0;

                function effect(item,length,progress){
                    if(!item||item.transition==="none")return;

                    if(item.transition==="blur"){
                        blur=Math.max(blur,12*progress);
                        return;
                    }

                    if(![
                        "fade-black",
                        "fade-white",
                        "dark-dissolve"
                    ].includes(item.transition))return;

                    if(progress>=opacity){
                        opacity=progress;
                        color=item.transition==="fade-white"
                            ? "#ffffff"
                            : item.transition==="dark-dissolve"
                                ? "#101d35"
                                : "#000000";
                    }
                }

                const previous=layout[index-1];

                if(previous){
                    const d=Math.min(
                        (previous.transition_duration??.6)/2,
                        clip.duration/2
                    );

                    if(d>0){
                        effect(
                            previous,d,
                            clamp(
                                1-(t-clip.timelineStart)/d,
                                0,1
                            )
                        );
                    }
                }

                if(layout[index+1]){
                    const d=Math.min(
                        (clip.transition_duration??.6)/2,
                        clip.duration/2
                    );

                    if(d>0){
                        effect(
                            clip,d,
                            clamp(
                                1-(clip.timelineEnd-t)/d,
                                0,1
                            )
                        );
                    }
                }

                if(curtain.current){
                    curtain.current.style.opacity=opacity;
                    curtain.current.style.background=color;
                }

                player.style.setProperty(
                    "--transition-blur",
                    `${blur}px`
                );

                if(
                    running.current &&
                    !player.seeking &&
                    player.currentTime>=clip.end-.035
                ){
                    advance();
                }
            }

            if(
                switching.current ||
                !player ||
                !clip
            ){
                if(motionCanvas.current){
                    motionCanvas.current.style.opacity="0";
                }
            }

            frame=requestAnimationFrame(tick);
        }

        frame=requestAnimationFrame(tick);

        return ()=>cancelAnimationFrame(frame);
    },[]);

    async function toggle(){
        if(running.current){
            pause();
            return;
        }

        if(desired.current>=total-.01){
            openAt(0,true);
            return;
        }

        const player=players.current[active.current];

        if(!player||player.readyState<2){
            openAt(desired.current,true);
            return;
        }

        try{
            await player.play();
            setRunning(true);
        }catch(e){
            setError(e.message||"Playback unavailable.");
        }
    }


    // LIVE_CROP_PREVIEW_V1

    const crop = options.crop;

    const cropStyle = crop ? {
        clipPath: `inset(
            ${crop.y * 100}%
            ${(1 - crop.x - crop.width) * 100}%
            ${(1 - crop.y - crop.height) * 100}%
            ${crop.x * 100}%
        )`,
    } : {};

    const previewStyle={

        filter:[
            `brightness(${1+(options.brightness||0)})`,
            `contrast(${options.contrast??1})`,
            `saturate(${options.saturation??1})`,
            options.grayscale?"grayscale(1)":"",
            options.blur?"blur(5px)":"",
            "blur(var(--transition-blur, 0px))",
        ].filter(Boolean).join(" "),

        transform:[
            `rotate(${options.rotation||0}deg)`,
            `scaleX(${options.flip_horizontal?-1:1})`,
            `scaleY(${options.flip_vertical?-1:1})`,
        ].join(" "),
    };

    const player=players.current[activeSlot];

    return (
        <div className="ut-player">

            <div
                ref={screen}
                className="ut-player-screen dual-preview"
            >
                {[0,1].map(index=>(
                    <video
                        key={index}
                        ref={node=>{
                            players.current[index]=node;
                        }}
                        playsInline
                        preload="auto"
                        style={{
                            ...previewStyle,
                            ...cropStyle,
                            opacity:index===activeSlot?1:0,
                            zIndex:index===activeSlot?2:1,
                        }}
                        onEnded={()=>{
                            if(index===active.current)advance();
                        }}
                    />
                ))}

                <canvas
                    ref={motionCanvas}
                    width={960}
                    height={540}
                    className="live-motion-canvas"
                    aria-hidden="true"
                />

                <div
                    ref={curtain}
                    className="dual-transition-curtain"
                />

                {!!clips.length&&<>
                    <CreativePreview
                        overlays={options.overlays||[]}
                        width={player?.videoWidth||1920}
                        height={player?.videoHeight||1080}
                        time={position/(options.speed||1)}
                        duration={total/(options.speed||1)}
                        editable={creativeEditing&&!playing}
                        change={change}
                        pause={pause}
                    />

                    <SubtitlePreview
                        options={options}
                        position={position}
                        assets={assets}
                    />
                </>}

                {loading&&(
                    <div className="dual-status">
                        <RefreshCw size={14}/>
                        Preparing video
                    </div>
                )}

                {error&&(
                    <div className="dual-error">
                        <strong>Preview unavailable</strong>
                        <span>{error}</span>

                        <button onClick={()=>{
                            tickets.current.clear();
                            slots.current=[null,null];
                            openAt(desired.current,false);
                        }}>
                            Retry preview
                        </button>
                    </div>
                )}
            </div>

            <div className="ut-player-controls">

                <button onClick={()=>openAt(
                    Math.max(0,position-5),
                    running.current
                )}>
                    <SkipBack size={17}/>
                </button>

                <button
                    disabled={!clips.length||loading}
                    onClick={toggle}
                >
                    {playing
                        ?<Pause size={20}/>
                        :<Play size={20}/>}
                </button>

                <button onClick={()=>openAt(
                    Math.min(total,position+5),
                    running.current
                )}>
                    <SkipForward size={17}/>
                </button>

                <span>
                    {formatTime(position)} / {formatTime(total)}
                </span>

                <button onClick={()=>{
                    screen.current?.requestFullscreen?.()
                        ?.catch(()=>{});
                }}>
                    <Maximize size={17}/>
                </button>

            </div>

            {audioError&&(
                <div className="ut-message">
                    {audioError}
                </div>
            )}

        </div>
    );
});

export default SequencePlayer;
