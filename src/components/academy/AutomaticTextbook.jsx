import React,{
    useState,
    useEffect,
    useCallback
} from "react";

import {
    Sparkles,
    BookOpen,
    Image,
    FileText,
    CheckCircle2,
    LoaderCircle,
    RefreshCw
} from "lucide-react";

import {
    textbookProductionAPI
} from "../../services/api";

import "./AutomaticTextbook.css";


const profiles={
    none:0,
    essential:3,
    standard:6,
    comprehensive:12,
    full:20
};


export default function AutomaticTextbook({
    project,
    onOpen
}){

    const [options,setOptions]=useState({
        depth:"comprehensive",
        language:"English",
        illustration_profile:"standard",
        paper:"A4",
        automatic_pdf:true,
        reuse_illustrations:true
    });

    const [jobs,setJobs]=useState([]);
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState("");

    const active=jobs.find(
        job=>["queued","processing"]
            .includes(job.status)
    );

    const refresh=useCallback(async()=>{

        const response=
            await textbookProductionAPI.jobs(
                project.id
            );

        setJobs(response.data);

    },[project.id]);


    useEffect(()=>{

        refresh().catch(error=>{
            setError(
                error?.response?.data?.detail
                || "Unable to load textbook jobs."
            );
        });

        const timer=setInterval(()=>{
            refresh().catch(()=>{});
        },4000);

        return ()=>clearInterval(timer);

    },[refresh]);


    function change(key,value){

        setOptions(previous=>({
            ...previous,
            [key]:value
        }));
    }


    async function generate(){

        if(active||busy)return;

        const maximum=
            profiles[options.illustration_profile];

        if(!window.confirm(
            `Generate a ${options.depth} textbook with `
            +`up to ${maximum} illustrations? `
            +"This operation may consume AI credits."
        ))return;

        setBusy(true);
        setError("");

        try{

            const response=
                await textbookProductionAPI.create(
                    project.id,
                    {
                        expected_revision:project.revision,
                        ...options
                    }
                );

            setJobs(previous=>[
                response.data,
                ...previous.filter(
                    job=>job.id!==response.data.id
                )
            ]);

        }catch(error){

            setError(
                error?.response?.data?.detail
                || "Unable to start textbook production."
            );

        }finally{

            setBusy(false);
        }
    }


    return (

        <section className="atb">

            <header className="atb-header">

                <div className="atb-symbol">
                    <Sparkles size={30}/>
                </div>

                <div>
                    <small>FIRST TECH ACADEMY</small>
                    <h2>Intelligent Textbook Author</h2>
                    <p>
                        Transform curriculum into
                        illustrated learning materials.
                    </p>
                </div>

            </header>

            <div className="atb-lesson">
                <BookOpen size={22}/>
                <div>
                    <small>SELECTED LESSON</small>
                    <strong>{project.title}</strong>
                </div>
            </div>

            {error&&(
                <div className="aps-error">{error}</div>
            )}

            <fieldset disabled={busy||!!active}>

                <div className="atb-grid">

                    <label>
                        Textbook depth
                        <select
                            value={options.depth}
                            onChange={e=>change(
                                "depth",e.target.value
                            )}
                        >
                            <option value="essential">
                                Essential
                            </option>
                            <option value="standard">
                                Standard
                            </option>
                            <option value="comprehensive">
                                Comprehensive
                            </option>
                        </select>
                    </label>

                    <label>
                        Illustration profile
                        <select
                            value={
                                options.illustration_profile
                            }
                            onChange={e=>change(
                                "illustration_profile",
                                e.target.value
                            )}
                        >
                            {Object.entries(profiles)
                                .map(([name,count])=>(
                                    <option
                                        key={name}
                                        value={name}
                                    >
                                        {name} — up to {count}
                                    </option>
                                ))}
                        </select>
                    </label>

                    <label>
                        Language
                        <select value="English"
                            onChange={()=>{}}
                        >
                            <option>English</option>
                        </select>
                    </label>

                    <label>
                        Paper format
                        <select
                            value={options.paper}
                            onChange={e=>change(
                                "paper",e.target.value
                            )}
                        >
                            <option>A4</option>
                            <option>Letter</option>
                        </select>
                    </label>

                </div>

                <div className="atb-checks">

                    {[
                        [
                            "automatic_pdf",
                            "Automatically render branded PDF"
                        ],
                        [
                            "reuse_illustrations",
                            "Reuse existing AI illustrations"
                        ]
                    ].map(([key,label])=>(
                        <label key={key}>
                            <input
                                type="checkbox"
                                checked={options[key]}
                                onChange={e=>change(
                                    key,e.target.checked
                                )}
                            />
                            {label}
                        </label>
                    ))}

                    <span>
                        <CheckCircle2 size={16}/>
                        Automatic document registration
                    </span>

                    <span>
                        <CheckCircle2 size={16}/>
                        Academic review required
                    </span>

                </div>

                <button
                    className="atb-generate"
                    onClick={generate}
                >
                    <Sparkles size={19}/>
                    Generate complete textbook
                </button>

            </fieldset>

            {active&&(

                <section className="atb-progress">

                    <div className="atb-progress-heading">

                        <LoaderCircle
                            className="atb-spin"
                            size={22}
                        />

                        <strong>{active.stage}</strong>

                        <span>{active.progress}%</span>

                    </div>

                    <div className="atb-progress-track">

                        <div style={{
                            width:`${Math.max(
                                0,Math.min(
                                    100,active.progress
                                )
                            )}%`
                        }}/>

                    </div>

                    <p>
                        Production continues in the
                        background. You can return later.
                    </p>

                </section>

            )}

            <section className="atb-history">

                <div className="atb-history-header">

                    <h3>Production history</h3>

                    <button
                        onClick={()=>refresh().catch(
                            ()=>setError(
                                "Unable to refresh jobs."
                            )
                        )}
                    >
                        <RefreshCw size={15}/>
                        Refresh
                    </button>

                </div>

                {!jobs.length&&(
                    <p>No textbook production jobs yet.</p>
                )}

                {jobs.map(job=>{

                    const result=job.result||{};

                    return (

                        <article
                            key={job.id}
                            className="atb-job"
                        >

                            <div className="atb-job-heading">

                                <strong>
                                    {result.title
                                        ||project.title}
                                </strong>

                                <span
                                    className={
                                        `atb-status ${job.status}`
                                    }
                                >
                                    {job.status}
                                </span>

                            </div>

                            <small>
                                {new Date(
                                    job.created_at
                                ).toLocaleString()}
                            </small>

                            {job.status==="completed"&&(

                                <>

                                    <div className="atb-metrics">

                                        <span>
                                            <BookOpen size={16}/>
                                            {
                                                result.statistics
                                                    ?.word_count||0
                                            } words
                                        </span>

                                        <span>
                                            <Image size={16}/>
                                            {
                                                result
                                                    .illustration_statistics
                                                    ?.total||0
                                            } illustrations
                                        </span>

                                        <span>
                                            <FileText size={16}/>
                                            {result.page_count||0}
                                            {" "}PDF pages
                                        </span>

                                    </div>

                                    {result.pdf_error&&(
                                        <p>{result.pdf_error}</p>
                                    )}

                                    {result.document_id&&(

                                        <button
                                            className="aps-primary"
                                            onClick={()=>onOpen(
                                                result.document_id
                                            )}
                                        >
                                            <BookOpen size={16}/>
                                            Open generated textbook
                                        </button>

                                    )}

                                </>

                            )}

                            {job.status==="failed"&&(
                                <p className="atb-failure">
                                    {job.error_message}
                                </p>
                            )}

                        </article>

                    );
                })}

            </section>

        </section>

    );
}
