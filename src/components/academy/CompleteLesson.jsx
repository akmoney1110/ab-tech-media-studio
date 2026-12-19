import {useEffect,useState,useRef} from "react";

import {
    Clapperboard,
    Download,
    Captions,
    CheckCircle2,
    AlertCircle,
    ShieldCheck,
    Film,
    Clock,
    FolderOpen,
} from "lucide-react";

import {
    academyJobAPI,
    academyProductionAPI,
    editorAPI,
    mediaAPI,
} from "../../services/api";

import "./CompleteLesson.css";

const isActive = job =>
    ["queued","processing"].includes(job?.status);

const errorText = error => {
    const detail=error?.response?.data?.detail;
    return typeof detail==="string"
        ?detail
        :error?.message||"Production failed.";
};

function downloadBlob(blob,name){

    const url=URL.createObjectURL(blob);

    const link=document.createElement("a");

    link.href=url;
    link.download=name;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export default function CompleteLesson({
    project,
    assets=[],
    dirty,
    onSave,
    refresh,
}){

    const [jobs,setJobs]=useState([]);
    const [selected,setSelected]=useState("");
    const [opening,setOpening]=useState(5);
    const [closing,setClosing]=useState(5);
    const [watermark,setWatermark]=useState(true);
    const [subtitles,setSubtitles]=useState(true);
    const [embed,setEmbed]=useState(true);
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState("");
    const [preview,setPreview]=useState("");
    const [loaded,setLoaded]=useState(false);

    const refreshed=useRef(new Set());

    const scenes=project.storyboard||[];

    const ready=scenes.filter(scene=>
        project.asset_ids?.includes(scene.asset_id)
        && assets.some(asset=>
            asset.id===scene.asset_id
            && asset.asset_type==="video"
        )
    );

    const active=jobs.find(isActive);

    const history=jobs.filter(
        job=>job.kind==="assembly"
    );

    const job=history.find(
        item=>item.id===selected
    );

    const result=job?.result||{};

    useEffect(()=>{

        let alive=true;
        let timer;

        async function load(){

            try{

                const response=
                    await academyJobAPI.jobs(project.id);

                if(!alive)return;

                setJobs(response.data);
                setLoaded(true);

                const assemblies=response.data.filter(
                    item=>item.kind==="assembly"
                );

                setSelected(old=>
                    assemblies.some(item=>item.id===old)
                    ?old
                    :assemblies[0]?.id||""
                );

                for(const item of assemblies){

                    if(
                        item.status==="completed" &&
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

        let alive=true;

        setPreview("");

        if(!result.video_asset_id)return;

        editorAPI.streamTicket(result.video_asset_id)
            .then(response=>{

                if(alive)setPreview(
                    response.data.url ||
                    response.data.stream_url ||
                    ""
                );
            })
            .catch(e=>{
                if(alive)setError(errorText(e));
            });

        return ()=>{alive=false;};

    },[result.video_asset_id]);

    async function assemble(){

        if(busy||active)return;

        if(!window.confirm(
            "Assemble all storyboard scenes into " +
            "one branded educational video?"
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

            const response=await academyJobAPI.create(
                project.id,
                {
                    kind:"assembly",
                    expected_revision:latest.revision,
                    parameters:{
                        opening_duration:opening,
                        closing_duration:closing,
                        watermark,
                        automatic_subtitles:subtitles,
                        embed_subtitles:subtitles&&embed,
                    },
                }
            );

            setJobs(old=>[
                response.data,
                ...old.filter(
                    item=>item.id!==response.data.id
                ),
            ]);

            setSelected(response.data.id);

        }catch(e){

            setError(errorText(e));

        }finally{

            setBusy(false);
        }
    }

    async function cancel(){

        if(job?.status!=="queued")return;

        try{

            const response=
                await academyJobAPI.cancel(job.id);

            setJobs(old=>old.map(item=>
                item.id===job.id?response.data:item
            ));

        }catch(e){

            setError(errorText(e));
        }
    }

    async function downloadVideo(){

        if(!result.video_asset_id)return;

        setBusy(true);

        try{

            const response=await mediaAPI.file(
                `/api/media/assets/${result.video_asset_id}/file/`
            );

            downloadBlob(
                response.data,
                "Complete-Educational-Lesson.mp4"
            );

        }catch(e){

            setError(errorText(e));

        }finally{

            setBusy(false);
        }
    }

    function downloadSubtitles(format){

        if(!result[format])return;

        downloadBlob(
            new Blob(
                [result[format]],
                {
                    type:format==="vtt"
                        ?"text/vtt"
                        :"application/x-subrip",
                }
            ),
            `Lesson-Subtitles.${format}`
        );
    }

    return (
        <section className="cl-production">

            <header className="cl-hero">
                <Clapperboard size={34}/>
                <div>
                    <small>FIRST TECH ACADEMY</small>
                    <h2>Complete Lesson Production</h2>
                    <p>
                        Assemble, brand and subtitle
                        your educational lesson.
                    </p>
                </div>
            </header>

            {error&&(
                <div className="cl-error">
                    <AlertCircle size={18}/>
                    {error}
                </div>
            )}

            <div className="cl-metrics">
                <article>
                    <Film size={20}/>
                    <small>Storyboard scenes</small>
                    <strong>{scenes.length}</strong>
                </article>
                <article>
                    <CheckCircle2 size={20}/>
                    <small>Videos available</small>
                    <strong>
                        {ready.length}/{scenes.length}
                    </strong>
                </article>
                <article>
                    <Captions size={20}/>
                    <small>Output quality</small>
                    <strong>Full HD</strong>
                </article>
            </div>

            <div className="cl-scenes">

                {scenes.map((scene,index)=>{

                    const available=ready.some(
                        item=>item.id===scene.id
                    );

                    return (
                        <div key={scene.id}>
                            <span>{index+1}</span>
                            <strong>{scene.title}</strong>
                            <small>
                                {available
                                    ?"Video ready"
                                    :"Video required"}
                            </small>
                            {available
                                ?<CheckCircle2 size={18}/>
                                :<Clock size={18}/>}
                        </div>
                    );
                })}

            </div>

            <div className="cl-settings">

                <label>
                    Opening duration
                    <select
                        value={opening}
                        onChange={e=>
                            setOpening(Number(e.target.value))
                        }
                    >
                        {[3,5,8,10,15].map(n=>(
                            <option key={n} value={n}>
                                {n} seconds
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Closing duration
                    <select
                        value={closing}
                        onChange={e=>
                            setClosing(Number(e.target.value))
                        }
                    >
                        {[3,5,8,10,15].map(n=>(
                            <option key={n} value={n}>
                                {n} seconds
                            </option>
                        ))}
                    </select>
                </label>

            </div>

            <div className="cl-options">

                <label>
                    <input
                        type="checkbox"
                        checked={watermark}
                        onChange={e=>
                            setWatermark(e.target.checked)
                        }
                    />
                    Official Academy watermark
                </label>

                <label>
                    <input
                        type="checkbox"
                        checked={subtitles}
                        onChange={e=>
                            setSubtitles(e.target.checked)
                        }
                    />
                    Automatically generate subtitles
                </label>

                <label>
                    <input
                        type="checkbox"
                        checked={subtitles&&embed}
                        disabled={!subtitles}
                        onChange={e=>
                            setEmbed(e.target.checked)
                        }
                    />
                    Embed subtitles permanently
                </label>

            </div>

            <button
                type="button"
                className="cl-primary"
                onClick={assemble}
                disabled={
                    !loaded||
                    busy||
                    !!active||
                    !scenes.length||
                    scenes.length>28||
                    ready.length!==scenes.length
                }
            >
                <Clapperboard size={20}/>
                {active
                    ?"Production in progress"
                    :busy
                    ?"Please wait..."
                    :"Assemble Complete Lesson"}
            </button>

            {!!history.length&&(
                <div className="cl-history">

                    <label>
                        Assembly history
                        <select
                            value={selected}
                            onChange={e=>
                                setSelected(e.target.value)
                            }
                        >
                            {history.map(item=>(
                                <option
                                    key={item.id}
                                    value={item.id}
                                >
                                    {item.status} · {
                                        new Date(item.created_at)
                                            .toLocaleString()
                                    }
                                </option>
                            ))}
                        </select>
                    </label>

                    {job&&(
                        <>
                            <div className="cl-progress">
                                <strong>{job.stage}</strong>
                                <strong>{job.progress}%</strong>
                            </div>

                            <progress
                                max={100}
                                value={job.progress}
                            />

                            {job.status==="queued"&&(
                                <button onClick={cancel}>
                                    Cancel queued assembly
                                </button>
                            )}

                            {job.error_message&&(
                                <p className="cl-error">
                                    {job.error_message}
                                </p>
                            )}

                            {job.status==="completed"&&(
                                <>
                                    <h3>Completed lesson</h3>

                                    {preview&&(
                                        <video
                                            controls
                                            playsInline
                                            src={preview}
                                        />
                                    )}

                                    <div className="cl-result">
                                        <span>
                                            Duration: {
                                                Math.round(
                                                    result.duration||0
                                                )
                                            }s
                                        </span>
                                        <span>
                                            Scenes: {
                                                result.scene_count
                                            }
                                        </span>
                                        <span>
                                            Subtitles: {
                                                result.subtitle_count||0
                                            }
                                        </span>
                                    </div>

                                    <div className="cl-downloads">

                                        <button
                                            disabled={busy}
                                            onClick={downloadVideo}
                                        >
                                            <Download size={17}/>
                                            Download MP4
                                        </button>

                                        <button
                                            disabled={!result.srt}
                                            onClick={()=>
                                                downloadSubtitles("srt")
                                            }
                                        >
                                            <Captions size={17}/>
                                            Download SRT
                                        </button>

                                        <button
                                            disabled={!result.vtt}
                                            onClick={()=>
                                                downloadSubtitles("vtt")
                                            }
                                        >
                                            <Download size={17}/>
                                            Download VTT
                                        </button>

                                    </div>

                                    <p className="cl-success">
                                        <FolderOpen size={18}/>
                                        Registered in Media Library.
                                        Open the Video Editor to
                                        continue editing.
                                    </p>

                                    {result.stale&&(
                                        <p className="cl-error">
                                            Project has changed since
                                            this assembly was created.
                                        </p>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </div>
            )}

            <footer>
                <ShieldCheck size={19}/>
                Academic review required.
                Existing published lessons remain unchanged.
            </footer>

        </section>
    );
}
