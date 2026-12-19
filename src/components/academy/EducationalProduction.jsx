import React, {
    useEffect,
    useState,
    useRef,
} from "react";

import {
    Sparkles,
    Clapperboard,
    RefreshCw,
    CheckCircle2,
    Clock,
    Play,
    Mic,
    Image,
    AlertCircle,
    ShieldCheck,
} from "lucide-react";

import {
    academyJobAPI,
    editorAPI,
    academyProductionAPI,
} from "../../services/api";

import "./EducationalProduction.css";

const activeStatus = status =>
    ["queued", "processing"].includes(status);

function errorText(error){

    const detail = error?.response?.data?.detail;

    return typeof detail === "string"
        ? detail
        : error?.message || "Production failed.";
}

function MediaPreview({id, type}){

    const [url,setUrl] = useState("");
    const [error,setError] = useState("");

    useEffect(()=>{

        let active = true;

        setUrl("");
        setError("");

        if(!id)return;

        editorAPI.streamTicket(id)
            .then(r=>{

                if(!active)return;

                const value =
                    r.data.url ||
                    r.data.stream_url;

                if(!value){
                    setError("Preview unavailable.");
                    return;
                }

                setUrl(value);
            })
            .catch(e=>{
                if(active)setError(errorText(e));
            });

        return ()=>{active=false;};

    },[id]);

    if(error)return <p>{error}</p>;

    if(!url)return <p>Loading preview...</p>;

    if(type==="image")
        return <img src={url} alt="Generated illustration"/>;

    if(type==="audio")
        return <audio controls src={url}/>;

    return <video controls playsInline src={url}/>;
}

export default function EducationalProduction({
    project,
    dirty,
    onSave,
    onApply,
    refresh,
    mode="script",
}){

    const [cap,setCap] = useState(null);
    const [jobs,setJobs] = useState([]);
    const [selected,setSelected] = useState("");
    const [sceneId,setSceneId] = useState("");
    const [duration,setDuration] = useState(600);
    const [language,setLanguage] = useState("English");
    const [voice,setVoice] = useState("Charon");
    const [style,setStyle] = useState("teacher");
    const [motion,setMotion] = useState("zoom-in");
    const [regenerateImage,setRegenerateImage] = useState(false);
    const [regenerateAudio,setRegenerateAudio] = useState(false);
    const [regenerateVideo,setRegenerateVideo] = useState(false);
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState("");
    const [preview,setPreview] = useState("video");

    const refreshed = useRef(new Set());

    // FILTER_PRODUCTION_HISTORY_V1
    const visibleJobs = jobs.filter(j=>j.kind===mode);

    const job = visibleJobs.find(j=>j.id===selected);

    const activeJob = jobs.find(j=>
        activeStatus(j.status)
    );

    const scene = project.storyboard.find(
        s=>s.id===sceneId
    );

    useEffect(()=>{

        let alive = true;

        academyJobAPI.capabilities()
            .then(r=>{
                if(alive)setCap(r.data);
            })
            .catch(e=>{
                if(alive)setError(errorText(e));
            });

        return ()=>{alive=false;};

    },[]);

    useEffect(()=>{

        let alive = true;
        let timer;

        async function load(){

            try{

                const r = await academyJobAPI.jobs(
                    project.id
                );

                if(!alive)return;

                setJobs(r.data);

                setSelected(old=>
                    r.data.some(j=>j.id===old && j.kind===mode)
                        ? old
                        : r.data.find(j=>j.kind===mode)?.id || ""
                );

                for(const item of r.data){

                    if(
                        item.status==="completed" &&
                        item.kind==="scene" &&
                        !refreshed.current.has(item.id)
                    ){
                        refreshed.current.add(item.id);
                        Promise.resolve(refresh?.())
                            .catch(()=>{});
                    }
                }

            }catch(e){

                if(alive)setError(errorText(e));

            }finally{

                if(alive)
                    timer=setTimeout(load,3500);
            }
        }

        load();

        return ()=>{
            alive=false;
            clearTimeout(timer);
        };

    },[project.id]);

    useEffect(()=>{

        if(
            !project.storyboard.some(
                s=>s.id===sceneId
            )
        ){
            setSceneId(
                project.storyboard[0]?.id || ""
            );
        }

    },[project.storyboard,sceneId]);

    async function generate(){

        if(busy||activeJob)return;

        if(!window.confirm(
            "Start educational production? " +
            "AI generation may consume API credits."
        ))return;

        setBusy(true);
        setError("");

        try{

            if(dirty){

                const saved=await onSave();

                if(!saved)return;
            }

            const latest=(
                await academyProductionAPI.project(
                    project.id
                )
            ).data;

            const parameters=mode==="script"
                ? {duration,language}
                : {
                    scene_id:sceneId,
                    voice,
                    style,
                    language,
                    motion,
                    regenerate_image:regenerateImage,
                    regenerate_audio:regenerateAudio,
                    regenerate_video:regenerateVideo,
                };

            const r=await academyJobAPI.create(
                project.id,
                {
                    kind:mode,
                    expected_revision:latest.revision,
                    parameters,
                }
            );

            setJobs(old=>[
                r.data,
                ...old.filter(j=>j.id!==r.data.id)
            ]);

            setSelected(r.data.id);

        }catch(e){

            setError(errorText(e));

        }finally{

            setBusy(false);
        }
    }

    async function cancel(){

        if(!job||job.status!=="queued")return;

        try{

            const r=await academyJobAPI.cancel(job.id);

            setJobs(old=>old.map(j=>
                j.id===r.data.id?r.data:j
            ));

        }catch(e){

            setError(errorText(e));
        }
    }

    async function apply(){

        if(!job||job.status!=="completed")return;

        if(dirty){

            setError(
                "Save or discard your current changes first."
            );

            return;
        }

        setBusy(true);
        setError("");

        try{

            const latest=(
                await academyProductionAPI.project(
                    project.id
                )
            ).data;

            if(
                latest.revision!==job.expected_revision ||
                latest.revision!==project.revision
            ){

                throw new Error(
                    "This result belongs to an earlier project " +
                    "revision. Review it before regenerating."
                );
            }

            const result=job.result;

            if(job.kind==="script"){

                if(!window.confirm(
                    "Replace the current teaching script, " +
                    "objectives and storyboard with this result?"
                ))return;

                onApply({
                    objectives:result.objectives,
                    teaching_script:result.teaching_script,
                    narration_script:result.narration_script,
                    storyboard:result.storyboard,
                    notes:[
                        latest.notes,
                        result.notes,
                    ].filter(Boolean).join("\n\n"),
                    asset_ids:latest.asset_ids,
                    status:"production",
                    checklist:Object.fromEntries(
                        Object.keys(
                            latest.checklist||{}
                        ).map(key=>[key,false])
                    ),
                });

            }else{

                if(!window.confirm(
                    "Use this generated video for its storyboard scene?"
                ))return;

                onApply({
                    storyboard:latest.storyboard.map(s=>
                        s.id===result.scene_id
                            ? {
                                ...s,
                                asset_id:result.video_asset_id,
                            }
                            : s
                    ),
                    asset_ids:[...new Set([
                        ...latest.asset_ids,
                        result.image_asset_id,
                        result.audio_asset_id,
                        result.video_asset_id,
                    ])],
                    status:"review",
                    checklist:{
                        ...latest.checklist,
                        visuals:false,
                        video:false,
                        narration:false,
                        subtitles:false,
                        branding:false,
                        quality_review:false,
                    },
                });
            }

        }catch(e){

            setError(errorText(e));

        }finally{

            setBusy(false);
        }
    }

    const result=job?.result||{};

    return (
        <section className="ep-studio">

            <header className="ep-header">
                <div className="ep-icon">
                    {mode==="script"
                        ? <Sparkles size={28}/>
                        : <Clapperboard size={28}/>}
                </div>

                <div>
                    <small>FIRST TECH ACADEMY · INTELLIGENCE</small>

                    <h2>
                        {mode==="script"
                            ?"Intelligent Lesson Writer"
                            :"Educational Scene Producer"}
                    </h2>

                    <p>
                        {mode==="script"
                            ?"Generate structured teaching content and visual storyboards."
                            :"Create illustrations, narration and synchronized educational videos."}
                    </p>
                </div>
            </header>

            {error&&(
                <div className="ep-error">
                    <AlertCircle size={18}/>
                    {error}
                </div>
            )}

            <div className="ep-settings">

                {mode==="script"?(
                    <label>
                        Target lesson duration
                        <select
                            value={duration}
                            onChange={e=>
                                setDuration(Number(e.target.value))
                            }
                        >
                            {[2,5,10,15,20,30].map(m=>(
                                <option key={m} value={m*60}>
                                    {m} minutes
                                </option>
                            ))}
                        </select>
                    </label>
                ):(
                    <label>
                        Storyboard scene
                        <select
                            value={sceneId}
                            onChange={e=>setSceneId(e.target.value)}
                        >
                            {project.storyboard.map((s,i)=>(
                                <option key={s.id} value={s.id}>
                                    {i+1}. {s.title}
                                </option>
                            ))}
                        </select>
                    </label>
                )}

                <label>
                    Teaching language
                    <select
                        value={language}
                        onChange={e=>setLanguage(e.target.value)}
                    >
                        {(cap?.languages||["English"]).map(v=>(
                            <option key={v}>{v}</option>
                        ))}
                    </select>
                </label>

                {mode==="scene"&&(
                    <>
                        <label>
                            Narration voice
                            <select
                                value={voice}
                                onChange={e=>setVoice(e.target.value)}
                            >
                                {(cap?.voices||["Charon"]).map(v=>(
                                    <option key={v}>{v}</option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Teaching style
                            <select
                                value={style}
                                onChange={e=>setStyle(e.target.value)}
                            >
                                {(cap?.styles||["teacher"]).map(v=>(
                                    <option key={v}>{v}</option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Camera motion
                            <select
                                value={motion}
                                onChange={e=>setMotion(e.target.value)}
                            >
                                {(cap?.motions||["zoom-in"]).map(v=>(
                                    <option key={v}>{v}</option>
                                ))}
                            </select>
                        </label>
                    </>
                )}

            </div>

            {mode==="scene"&&scene&&(
                <div className="ep-scene-summary">
                    <small>SELECTED SCENE</small>
                    <h3>{scene.title}</h3>
                    <p>{scene.visual}</p>
                    <p>{scene.narration}</p>
                    <strong>
                        Planned duration: {scene.duration}s
                    </strong>
                </div>
            )}

            {mode==="scene"&&(
                <div className="ep-regenerate">
                    <strong>Regeneration controls</strong>

                    {[
                        ["New illustration",regenerateImage,setRegenerateImage],
                        ["New narration",regenerateAudio,setRegenerateAudio],
                        ["Render video again",regenerateVideo,setRegenerateVideo],
                    ].map(([label,value,setValue])=>(
                        <label key={label}>
                            <input
                                type="checkbox"
                                checked={value}
                                onChange={e=>setValue(e.target.checked)}
                            />
                            {label}
                        </label>
                    ))}

                    <small>
                        Matching existing media will otherwise be reused.
                    </small>
                </div>
            )}

            <button
                type="button"
                className="ep-primary"
                disabled={
                    busy ||
                    !!activeJob ||
                    !cap ||
                    (
                        mode==="script" &&
                        !cap.script_configured
                    ) ||
                    (
                        mode==="scene" &&
                        (!scene?.visual?.trim() ||
                         !scene?.narration?.trim())
                    )
                }
                onClick={generate}
            >
                <Sparkles size={18}/>
                {busy?"Please wait...":
                 activeJob?"Production in progress":
                 mode==="script"?"Generate lesson":
                 "Produce educational scene"}
            </button>

            {!!visibleJobs.length&&(
                <div className="ep-history">

                    <label>
                        Production history

                        <select
                            value={selected}
                            onChange={e=>setSelected(e.target.value)}
                        >
                            {visibleJobs.map(j=>(
                                <option key={j.id} value={j.id}>
                                    {j.kind==="script"
                                        ?"Teaching script"
                                        :"Scene production"}
                                    {" · "}
                                    {j.status}
                                    {" · "}
                                    {new Date(j.created_at)
                                        .toLocaleString()}
                                </option>
                            ))}
                        </select>
                    </label>

                    {job&&(
                        <div className="ep-job">

                            <div className="ep-job-heading">
                                {job.status==="completed"
                                    ?<CheckCircle2 size={22}/>
                                    :<Clock size={22}/>}

                                <strong>{job.stage}</strong>
                                <span>{job.progress}%</span>
                            </div>

                            <progress
                                max={100}
                                value={job.progress}
                            />

                            {activeStatus(job.status)&&(
                                <p>
                                    Production continues on the
                                    background worker.
                                </p>
                            )}

                            {job.status==="queued"&&(
                                <button onClick={cancel}>
                                    Cancel queued production
                                </button>
                            )}

                            {job.error_message&&(
                                <p className="ep-error">
                                    {job.error_message}
                                </p>
                            )}

                            {job.status==="completed"&&(
                                <>
                                    {job.kind==="script"?(
                                        <div className="ep-script-result">
                                            <h3>Learning objectives</h3>
                                            <p>{result.objectives}</p>

                                            <h3>Teaching script</h3>
                                            <p>{result.teaching_script}</p>

                                            <h3>
                                                Storyboard ·
                                                {" "}
                                                {result.storyboard?.length||0}
                                                {" "}scenes
                                            </h3>

                                            {result.storyboard?.map((s,i)=>(
                                                <article key={s.id}>
                                                    <strong>
                                                        {i+1}. {s.title}
                                                    </strong>
                                                    <small>{s.duration}s</small>
                                                    <p>{s.visual}</p>
                                                    <p>{s.narration}</p>
                                                </article>
                                            ))}
                                        </div>
                                    ):(
                                        <>
                                            <div className="ep-preview-tabs">
                                                {[
                                                    ["video",Play],
                                                    ["image",Image],
                                                    ["audio",Mic],
                                                ].map(([id,Icon])=>(
                                                    <button
                                                        key={id}
                                                        className={
                                                            preview===id
                                                            ?"active":""
                                                        }
                                                        onClick={()=>setPreview(id)}
                                                    >
                                                        <Icon size={16}/>
                                                        {id}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="ep-preview">
                                                <MediaPreview
                                                    key={`${job.id}-${preview}`}
                                                    type={preview}
                                                    id={result[
                                                        `${preview}_asset_id`
                                                    ]}
                                                />
                                            </div>

                                            <div className="ep-metrics">
                                                <div>
                                                    <small>Planned</small>
                                                    <strong>
                                                        {result.planned_duration}s
                                                    </strong>
                                                </div>

                                                <div>
                                                    <small>Narration</small>
                                                    <strong>
                                                        {result.narration_duration}s
                                                    </strong>
                                                </div>

                                                <div>
                                                    <small>Final video</small>
                                                    <strong>
                                                        {result.actual_duration}s
                                                    </strong>
                                                </div>
                                            </div>

                                            <p>
                                                {result.reused_video
                                                    ?"Existing video reused."
                                                    :"New video registered in Media Library."}
                                            </p>
                                        </>
                                    )}

                                    <button
                                        className="ep-primary"
                                        disabled={busy||dirty}
                                        onClick={apply}
                                    >
                                        <CheckCircle2 size={18}/>
                                        {job.kind==="script"
                                            ?"Apply generated lesson"
                                            :"Use generated scene"}
                                    </button>

                                    <small>
                                        Save the project after applying.
                                    </small>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            <footer className="ep-footer">
                <ShieldCheck size={18}/>
                All generated content requires academic review.
                Existing published lessons remain unchanged.
            </footer>

        </section>
    );
}
