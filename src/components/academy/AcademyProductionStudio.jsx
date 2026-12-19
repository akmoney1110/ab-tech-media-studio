import React from "react";
import BatchProductionStudio from "./BatchProductionStudio";
// CENTRAL_LIBRARY_INTEGRATION_V2
import EducationalLibrary from "./EducationalLibrary";
import {LibraryBig as EducationalLibraryIcon} from "lucide-react";
import TextbookStudio from "./TextbookStudio";
// COMPLETE_LESSON_WORKSPACE_V1
import CompleteLesson from "./CompleteLesson";
import EducationalProduction from "./EducationalProduction";
// ACADEMY_INTELLIGENT_PRODUCTION_V2
import {useEffect,useState} from "react";

import {
    GraduationCap, BookOpen, Clapperboard,
    Mic, Image, FileText, Save, Plus,
    ArrowLeft, CheckCircle2, Layers,
    Trash2, ArrowUp, ArrowDown, FolderOpen,
    RefreshCw, ShieldCheck, Search,
} from "lucide-react";

import {
    academyProductionAPI as api,
    editorAPI,
} from "../../services/api";

import CreativeWorkspace from "../CreativeWorkspace";

import "./AcademyProductionStudio.css";

const checks=[
    ["objectives","Learning objectives"],
    ["script","Teaching script"],
    ["storyboard","Scene storyboard"],
    ["visuals","Educational visuals"],
    ["video","Edited lesson video"],
    ["narration","Narration"],
    ["subtitles","Subtitles"],
    ["branding","Academy branding"],
    ["learning_materials","Learning materials"],
    ["presentation","Teaching presentation"],
    ["quality_review","Final quality review"],
];

const tabs=[
    ["overview","Overview",BookOpen],
    ["script","Teaching script",FileText],
    ["storyboard","Storyboard",Layers],
    ["resources","Resources",FolderOpen],
    ["review","Quality review",ShieldCheck],
];

const tools=[
    ["editor","Video Editor",Clapperboard],
    ["audio","Audio Studio",Mic],
    ["image","Image Studio",Image],
    ["library","Media Library",FolderOpen],
    ["exports","Export Manager",Layers],
];

function errorText(error){
    const data=error.response?.data;
    return data?.detail ||
        (data?JSON.stringify(data):error.message);
}

function AcademyProductionWorkspace({
    assets=[],
    exports=[],
    refresh,
    navigate,
}){

    const [catalog,setCatalog]=useState({
        academic_levels:[],
        professional_courses:[],
    });

    const [programme,setProgramme]=useState("academic");
    const [parent,setParent]=useState("");
    const [middle,setMiddle]=useState("");
    const [lesson,setLesson]=useState("");

    const [middleItems,setMiddleItems]=useState([]);
    const [lessons,setLessons]=useState([]);

    const [projects,setProjects]=useState([]);
    const [total,setTotal]=useState(0);
    const [page,setPage]=useState(1);
    const [search,setSearch]=useState("");

    const [project,setProject]=useState(null);
    const [tab,setTab]=useState("overview");
    const [mode,setMode]=useState("production");

    const [libraryDocument,setLibraryDocument]=useState(null);
    const [textbookDirty,setTextbookDirty]=useState(false);


    const [videoProjects,setVideoProjects]=useState([]);

    const [busy,setBusy]=useState(false);
    const [dirty,setDirty]=useState(false);
    const [message,setMessage]=useState("");
    const [error,setError]=useState("");

    const [assetChoice,setAssetChoice]=useState("");
    const [videoChoice,setVideoChoice]=useState("");

    useEffect(()=>{
        let active=true;

        api.curriculum()
            .then(r=>active&&setCatalog(r.data))
            .catch(e=>active&&setError(errorText(e)));

        return ()=>{active=false};
    },[]);

    useEffect(()=>{
        let active=true;

        api.projects({page,search})
            .then(r=>{
                if(!active)return;
                setProjects(r.data.results);
                setTotal(r.data.count);
            })
            .catch(e=>active&&setError(errorText(e)));

        return ()=>{active=false};
    },[page,search]);

    useEffect(()=>{
        let active=true;

        setMiddleItems([]);
        setLessons([]);
        setMiddle("");
        setLesson("");

        if(parent){
            api.children(
                programme==="academic"
                    ?"terms":"modules",
                parent
            ).then(r=>{
                if(active)setMiddleItems(r.data);
            }).catch(e=>{
                if(active)setError(errorText(e));
            });
        }

        return ()=>{active=false};
    },[parent,programme]);

    useEffect(()=>{
        let active=true;

        setLessons([]);
        setLesson("");

        if(middle){
            api.children(
                programme==="academic"
                    ?"academic-lessons"
                    :"professional-lessons",
                middle
            ).then(r=>{
                if(active)setLessons(r.data);
            }).catch(e=>{
                if(active)setError(errorText(e));
            });
        }

        return ()=>{active=false};
    },[middle,programme]);

    useEffect(()=>{
        if(tab!=="resources")return;

        let active=true;

        editorAPI.projects()
            .then(r=>active&&setVideoProjects(r.data))
            .catch(e=>active&&setError(errorText(e)));

        return ()=>{active=false};
    },[tab]);

    useEffect(()=>{
        function beforeUnload(event){
            if(!dirty)return;
            event.preventDefault();
            event.returnValue="";
        }

        window.addEventListener(
            "beforeunload",beforeUnload
        );

        return ()=>window.removeEventListener(
            "beforeunload",beforeUnload
        );
    },[dirty]);

    function update(values){
        setProject(p=>({...p,...values}));
        setDirty(true);
        setMessage("");
    }

    function confirmLeave(){
        return (!dirty&&!textbookDirty)||window.confirm(
            "Discard unsaved production or textbook changes?"
        );
    }

    async function openLibraryDocument(item){

        if(busy||!confirmLeave())return;

        setBusy(true);
        setError("");
        setMessage("");

        try{

            const response=await api.project(
                item.project_id
            );

            setProject(response.data);
            setLibraryDocument(item.id);
            setDirty(false);
            setTextbookDirty(false);
            setTab("resources");
            setMode("production");

        }catch(error){

            setError(errorText(error));

        }finally{

            setBusy(false);
        }
    }

    async function openProject(id){

        if(!confirmLeave())return;

        setBusy(true);
        setError("");

        try{
            const r=await api.project(id);
            setProject(r.data);
            setDirty(false);
            setLibraryDocument(null);
            setTextbookDirty(false);
            setTab("overview");
        }catch(e){
            setError(errorText(e));
        }finally{
            setBusy(false);
        }
    }

    async function createProject(){

        if(!lesson||!confirmLeave())return;

        setBusy(true);
        setError("");

        try{
            const r=await api.create({
                programme,
                lesson_id:Number(lesson),
            });

            setProject(r.data);
            setDirty(false);
            setLibraryDocument(null);
            setTextbookDirty(false);
            setTab("overview");

            const list=await api.projects({page,search});
            setProjects(list.data.results);
            setTotal(list.data.count);

        }catch(e){
            setError(errorText(e));
        }finally{
            setBusy(false);
        }
    }

    async function save(){

        if(!project||busy)return false;

        setBusy(true);
        setError("");

        try{

            const fields=[
                "title","status","objectives",
                "teaching_script","narration_script",
                "notes","storyboard","checklist",
                "asset_ids","video_project_ids",
            ];

            const data=Object.fromEntries(
                fields.map(key=>[key,project[key]])
            );

            data.expected_revision=project.revision;

            const r=await api.save(project.id,data);

            setProject(r.data);
            setDirty(false);
            setMessage("Production project saved.");

            setProjects(old=>old.map(p=>
                p.id===r.data.id?r.data:p
            ));

            return true;

        }catch(e){
            setError(errorText(e));
            return false;
        }finally{
            setBusy(false);
        }
    }

    async function launchTool(id){

        if(dirty&&!(await save()))return;

        navigate(id);
    }

    function addScene(){

        update({
            storyboard:[
                ...project.storyboard,
                {
                    id:crypto.randomUUID(),
                    title:`Scene ${project.storyboard.length+1}`,
                    visual:"",
                    narration:"",
                    duration:30,
                    asset_id:null,
                },
            ],
        });
    }

    function changeScene(id,values){

        update({
            storyboard:project.storyboard.map(scene=>
                scene.id===id
                    ?{...scene,...values}
                    :scene
            ),
        });
    }

    function moveScene(index,direction){

        const scenes=[...project.storyboard];
        const next=index+direction;

        if(next<0||next>=scenes.length)return;

        [scenes[index],scenes[next]]=[
            scenes[next],scenes[index]
        ];

        update({storyboard:scenes});
    }

    const progress=project?Math.round(
        checks.filter(([key])=>
            project.checklist?.[key]
        ).length/checks.length*100
    ):0;

    const parentItems=programme==="academic"
        ?catalog.academic_levels
        :catalog.professional_courses;

    const snapshot=project?.curriculum_snapshot||{};

    return (
        <div className="aps">

            <header className="aps-hero">
                <div className="aps-brand">
                    <GraduationCap size={44}/>
                    <div>
                        <small>FIRST TECH ACADEMY</small>
                        <h1>Production Studio</h1>
                        <p>Education. simplified.</p>
                    </div>
                </div>

                <div className="aps-actions">
                    <button onClick={()=>{
                        if(confirmLeave()){
                            setMode("production");
                            setProject(null);
                            setDirty(false);
                            setTextbookDirty(false);
                            setLibraryDocument(null);
                        }
                    }}>
                        <FolderOpen size={17}/>
                        Projects
                    </button>

                    <button
                        disabled={busy}
                        onClick={()=>{

                            if(!confirmLeave())return;

                            setProject(null);
                            setDirty(false);
                            setTextbookDirty(false);
                            setLibraryDocument(null);
                            setMessage("");
                            setError("");
                            setMode("library");
                        }}
                    >
                        <EducationalLibraryIcon size={17}/>
                        Educational Library
                    </button>

                    <button onClick={async()=>{
                        if(textbookDirty&&!confirmLeave())return;
                        if(dirty&&!(await save()))return;
                        setTextbookDirty(false);
                        setLibraryDocument(null);
                        setMode(m=>m==="branding"
                            ?"production":"branding");
                    }}>
                        <ShieldCheck size={17}/>
                        {mode==="branding"
                            ?"Production Studio"
                            :"Video Branding"}
                    </button>
                </div>
            </header>

            {error&&<div className="aps-error">{error}</div>}
            {message&&<div className="aps-message">{message}</div>}

            {mode==="library"?(
                <EducationalLibrary
                    onEdit={openLibraryDocument}
                />
            ):mode==="branding"?(
                <CreativeWorkspace
                    page="academy"
                    assets={assets}
                    exports={exports}
                    refresh={refresh}
                    navigate={navigate}
                />
            ):!project?(

                <div className="aps-dashboard">

                    <div className="aps-stats">
                        <article>
                            <span>Academic levels</span>
                            <strong>
                                {catalog.academic_levels.length}
                            </strong>
                        </article>
                        <article>
                            <span>Professional courses</span>
                            <strong>
                                {catalog.professional_courses.length}
                            </strong>
                        </article>
                        <article>
                            <span>Production projects</span>
                            <strong>{total}</strong>
                        </article>
                    </div>

                    <section className="aps-panel">
                        <small>CURRICULUM CONNECT</small>
                        <h2>Create lesson production</h2>

                        <div className="aps-switch">
                            {["academic","professional"].map(p=>(
                                <button
                                    key={p}
                                    className={programme===p?"active":""}
                                    onClick={()=>{
                                        setProgramme(p);
                                        setParent("");
                                    }}
                                >
                                    {p==="academic"
                                        ?"Academic Forms"
                                        :"Professional Courses"}
                                </button>
                            ))}
                        </div>

                        <div className="aps-fields">
                            <label>
                                {programme==="academic"
                                    ?"Select form":"Select course"}

                                <select
                                    value={parent}
                                    onChange={e=>setParent(e.target.value)}
                                >
                                    <option value="">Choose...</option>
                                    {parentItems.map(p=>(
                                        <option key={p.id} value={p.id}>
                                            {p.name||p.title}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                {programme==="academic"
                                    ?"Select term":"Select module"}

                                <select
                                    value={middle}
                                    disabled={!parent}
                                    onChange={e=>setMiddle(e.target.value)}
                                >
                                    <option value="">Choose...</option>
                                    {middleItems.map(p=>(
                                        <option key={p.id} value={p.id}>
                                            {p.name||p.title}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                Select lesson
                                <select
                                    value={lesson}
                                    disabled={!middle}
                                    onChange={e=>setLesson(e.target.value)}
                                >
                                    <option value="">Choose...</option>
                                    {lessons.map(p=>(
                                        <option key={p.id} value={p.id}>
                                            {p.title}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        <button
                            className="aps-primary"
                            disabled={!lesson||busy}
                            onClick={createProject}
                        >
                            <Plus size={18}/>
                            {busy?"Please wait...":"Open lesson production"}
                        </button>
                    </section>

                    <section className="aps-panel">

                        <div className="aps-heading">
                            <h2>Your lesson projects</h2>
                            <div className="aps-search">
                                <Search size={16}/>
                                <input
                                    placeholder="Search lessons..."
                                    value={search}
                                    onChange={e=>{
                                        setSearch(e.target.value);
                                        setPage(1);
                                    }}
                                />
                            </div>
                        </div>

                        <div className="aps-project-grid">
                            {projects.map(p=>(
                                <button
                                    className="aps-project"
                                    key={p.id}
                                    disabled={busy}
                                    onClick={()=>openProject(p.id)}
                                >
                                    <BookOpen size={26}/>
                                    <small>
                                        {p.curriculum_snapshot.form||
                                         p.curriculum_snapshot.course}
                                    </small>
                                    <h3>{p.title}</h3>
                                    <span className="aps-status">
                                        {p.status}
                                    </span>
                                    <progress
                                        value={p.progress}
                                        max={100}
                                    />
                                    <span>{p.progress}% complete</span>
                                </button>
                            ))}
                        </div>

                        {!projects.length&&(
                            <p>No production projects found.</p>
                        )}

                        <div className="aps-actions">
                            <button
                                disabled={page<=1}
                                onClick={()=>setPage(p=>p-1)}
                            >Previous</button>
                            <span>Page {page}</span>
                            <button
                                disabled={page*50>=total}
                                onClick={()=>setPage(p=>p+1)}
                            >Next</button>
                        </div>
                    </section>
                </div>

            ):(
                <fieldset
                    className="aps-project-workspace"
                    disabled={busy}
                >

                    <div className="aps-heading">
                        <button onClick={()=>{
                            if(confirmLeave()){
                                setProject(null);
                                setDirty(false);
                                setTextbookDirty(false);
                                setLibraryDocument(null);
                            }
                        }}>
                            <ArrowLeft size={17}/>
                            All projects
                        </button>

                        <div className="aps-actions">
                            <span>
                                {dirty?"Unsaved changes":"Saved"}
                            </span>
                            <button
                                className="aps-primary"
                                onClick={save}
                            >
                                <Save size={17}/>
                                {busy?"Saving...":"Save project"}
                            </button>
                        </div>
                    </div>

                    <section className="aps-panel">
                        <small>
                            {snapshot.form||snapshot.course}
                            {" · "}
                            {snapshot.term||snapshot.module}
                        </small>

                        <h1>{project.title}</h1>

                        <div className="aps-heading">
                            <span>{progress}% complete</span>
                            <span className="aps-status">
                                {project.status}
                            </span>
                        </div>

                        <progress value={progress} max={100}/>
                    </section>

                    <nav className="aps-tabs">
                        {tabs.map(([id,label,Icon])=>(
                            <button
                                key={id}
                                className={tab===id?"active":""}
                                onClick={()=>{

                                    if(
                                        tab==="resources"
                                        &&id!==tab
                                        &&textbookDirty
                                    ){
                                        if(!confirmLeave())return;
                                        setTextbookDirty(false);
                                    }

                                    if(id!==tab){
                                        setLibraryDocument(null);
                                    }

                                    setTab(id);
                                }}
                            >
                                <Icon size={17}/>
                                {label}
                            </button>
                        ))}
                    </nav>

                    {tab==="overview"&&(
                        <>
                            <section className="aps-panel">
                                <h2>Lesson information</h2>

                                <label>Production title
                                    <input
                                        value={project.title}
                                        onChange={e=>update({
                                            title:e.target.value
                                        })}
                                    />
                                </label>

                                <p>{snapshot.description}</p>

                                <label>Learning objectives
                                    <textarea
                                        rows={7}
                                        value={project.objectives}
                                        onChange={e=>update({
                                            objectives:e.target.value
                                        })}
                                    />
                                </label>

                                <label>Production notes
                                    <textarea
                                        rows={5}
                                        value={project.notes}
                                        onChange={e=>update({
                                            notes:e.target.value
                                        })}
                                    />
                                </label>
                            </section>

                            <section className="aps-panel">
                                <h2>Production tools</h2>

                                <div className="aps-tool-grid">
                                    {tools.map(([id,label,Icon])=>(
                                        <button
                                            key={id}
                                            onClick={()=>launchTool(id)}
                                        >
                                            <Icon size={27}/>
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </section>
                        </>
                    )}

                    {tab==="script"&&(
                        <section className="aps-panel">

                            <EducationalProduction
                                key={`${project.id}-script`}
                                project={project}
                                dirty={dirty}
                                onSave={save}
                                onApply={update}
                                refresh={refresh}
                                mode="script"
                            />


                            <h2>Teaching script</h2>

                            <p>
                                Explain each concept using
                                simple language, examples
                                and visual demonstrations.
                            </p>

                            <textarea
                                rows={18}
                                value={project.teaching_script}
                                placeholder="Write the complete lesson..."
                                onChange={e=>update({
                                    teaching_script:e.target.value
                                })}
                            />

                            <h2>Narration script</h2>

                            <textarea
                                rows={12}
                                value={project.narration_script}
                                placeholder="Write the spoken narration..."
                                onChange={e=>update({
                                    narration_script:e.target.value
                                })}
                            />
                        </section>
                    )}

                    
                {tab==="storyboard"&&(
                    <CompleteLesson
                        key={project.id}
                        project={project}
                        assets={assets}
                        dirty={dirty}
                        onSave={save}
                        refresh={refresh}
                    />
                )}

{tab==="storyboard"&&(
                        <section className="aps-panel">

                            <EducationalProduction
                                key={`${project.id}-scene`}
                                project={project}
                                dirty={dirty}
                                onSave={save}
                                onApply={update}
                                refresh={refresh}
                                mode="scene"
                            />


                            <div className="aps-heading">
                                <div>
                                    <h2>Educational storyboard</h2>
                                    <p>
                                        {project.storyboard.length} scenes
                                        {" · "}
                                        {project.storyboard.reduce(
                                            (sum,s)=>sum+Number(s.duration),0
                                        )} seconds
                                    </p>
                                </div>

                                <button
                                    className="aps-primary"
                                    disabled={project.storyboard.length>=100}
                                    onClick={addScene}
                                >
                                    <Plus size={17}/> Add scene
                                </button>
                            </div>

                            {project.storyboard.map((scene,index)=>(
                                <article
                                    className="aps-scene"
                                    key={scene.id}
                                >

                                    <div className="aps-heading">
                                        <small>
                                            SCENE {String(index+1).padStart(2,"0")}
                                        </small>

                                        <div className="aps-actions">
                                            <button
                                                aria-label="Move scene up"
                                                disabled={index===0}
                                                onClick={()=>moveScene(index,-1)}
                                            ><ArrowUp size={16}/></button>

                                            <button
                                                aria-label="Move scene down"
                                                disabled={index===project.storyboard.length-1}
                                                onClick={()=>moveScene(index,1)}
                                            ><ArrowDown size={16}/></button>

                                            <button
                                                aria-label="Delete scene"
                                                onClick={()=>update({
                                                    storyboard:project.storyboard.filter(
                                                        s=>s.id!==scene.id
                                                    )
                                                })}
                                            ><Trash2 size={16}/></button>
                                        </div>
                                    </div>

                                    <label>Scene title
                                        <input
                                            value={scene.title}
                                            onChange={e=>changeScene(
                                                scene.id,{title:e.target.value}
                                            )}
                                        />
                                    </label>

                                    <div className="aps-fields">
                                        <label>Visual direction
                                            <textarea
                                                rows={5}
                                                value={scene.visual}
                                                placeholder="Describe the demonstration..."
                                                onChange={e=>changeScene(
                                                    scene.id,{visual:e.target.value}
                                                )}
                                            />
                                        </label>

                                        <label>Narration
                                            <textarea
                                                rows={5}
                                                value={scene.narration}
                                                onChange={e=>changeScene(
                                                    scene.id,{narration:e.target.value}
                                                )}
                                            />
                                        </label>
                                    </div>

                                    <div className="aps-fields">
                                        <label>Duration in seconds
                                            <input
                                                type="number"
                                                min={1}
                                                max={600}
                                                value={scene.duration}
                                                onChange={e=>changeScene(
                                                    scene.id,{
                                                        duration:Number(e.target.value)
                                                    }
                                                )}
                                            />
                                        </label>

                                        <label>Visual asset
                                            <select
                                                value={scene.asset_id||""}
                                                onChange={e=>changeScene(
                                                    scene.id,{
                                                        asset_id:e.target.value||null
                                                    }
                                                )}
                                            >
                                                <option value="">No asset linked</option>
                                                {assets.filter(a=>
                                                    ["image","video"].includes(a.asset_type)
                                                ).map(a=>(
                                                    <option key={a.id} value={a.id}>
                                                        {a.title}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    </div>
                                </article>
                            ))}
                        </section>
                    )}

                    
                    {/* TEXTBOOK_PUBLISHING_WORKSPACE_V1 */}

                    {tab==="resources"&&(
                        <TextbookStudio
                            key={`${project.id}:${libraryDocument||"default"}`}
                            project={project}
                            assets={assets}
                            initialDocumentId={libraryDocument}
                            onDirtyChange={setTextbookDirty}
                        />
                    )}

{tab==="resources"&&(
                        <section className="aps-panel">

                            <h2>Lesson media resources</h2>

                            <div className="aps-fields">
                                <select
                                    value={assetChoice}
                                    onChange={e=>setAssetChoice(e.target.value)}
                                >
                                    <option value="">Choose media asset</option>
                                    {assets.map(a=>(
                                        <option key={a.id} value={a.id}>
                                            {a.title} — {a.asset_type}
                                        </option>
                                    ))}
                                </select>

                                <button
                                    disabled={!assetChoice}
                                    onClick={()=>{
                                        update({
                                            asset_ids:[...new Set([
                                                ...project.asset_ids,
                                                assetChoice
                                            ])]
                                        });
                                        setAssetChoice("");
                                    }}
                                ><Plus size={17}/> Attach asset</button>
                            </div>

                            {project.asset_ids.map(id=>(
                                <div className="aps-resource" key={id}>
                                    <FolderOpen size={20}/>
                                    <span>
                                        {assets.find(a=>a.id===id)?.title||
                                         `Media asset ${id}`}
                                    </span>
                                    <button onClick={()=>update({
                                        asset_ids:project.asset_ids.filter(
                                            a=>a!==id
                                        )
                                    })}><Trash2 size={16}/></button>
                                </div>
                            ))}

                            <h2>Linked video projects</h2>

                            <div className="aps-fields">
                                <select
                                    value={videoChoice}
                                    onChange={e=>setVideoChoice(e.target.value)}
                                >
                                    <option value="">Choose saved video project</option>
                                    {videoProjects.map(p=>(
                                        <option key={p.id} value={p.id}>
                                            {p.title}
                                        </option>
                                    ))}
                                </select>

                                <button
                                    disabled={!videoChoice}
                                    onClick={()=>{
                                        update({
                                            video_project_ids:[...new Set([
                                                ...project.video_project_ids,
                                                videoChoice
                                            ])]
                                        });
                                        setVideoChoice("");
                                    }}
                                ><Plus size={17}/> Link project</button>
                            </div>

                            {project.video_project_ids.map(id=>(
                                <div className="aps-resource" key={id}>
                                    <Clapperboard size={20}/>
                                    <span>
                                        {videoProjects.find(p=>p.id===id)?.title||
                                         `Video project ${id}`}
                                    </span>
                                    <button onClick={()=>update({
                                        video_project_ids:
                                            project.video_project_ids.filter(
                                                p=>p!==id
                                            )
                                    })}><Trash2 size={16}/></button>
                                </div>
                            ))}

                            <button onClick={()=>launchTool("editor")}>
                                <Clapperboard size={17}/>
                                Open Video Editor
                            </button>
                        </section>
                    )}

                    {tab==="review"&&(
                        <section className="aps-panel">

                            <h2>Production quality checklist</h2>

                            {checks.map(([key,label])=>(
                                <label
                                    className="aps-check"
                                    key={key}
                                >
                                    <input
                                        type="checkbox"
                                        checked={!!project.checklist[key]}
                                        onChange={e=>update({
                                            checklist:{
                                                ...project.checklist,
                                                [key]:e.target.checked
                                            },
                                            ...(!e.target.checked&&
                                                ["approved","ready"].includes(project.status)
                                                ?{status:"review"}:{})
                                        })}
                                    />
                                    {label}
                                </label>
                            ))}

                            <label>Production status
                                <select
                                    value={project.status}
                                    onChange={e=>update({
                                        status:e.target.value
                                    })}
                                >
                                    <option value="draft">Draft</option>
                                    <option value="production">In production</option>
                                    <option value="review">Under review</option>
                                    <option value="approved" disabled={progress!==100}>
                                        Approved
                                    </option>
                                    <option value="ready" disabled={progress!==100}>
                                        Ready to publish
                                    </option>
                                </select>
                            </label>

                            <p className="aps-notice">
                                <ShieldCheck size={20}/>
                                Production approval does not publish
                                or replace existing student lessons.
                            </p>
                        </section>
                    )}

                </fieldset>
            )}

        </div>
    );
}


// BATCH_DASHBOARD_INTEGRATION_V1
export default function AcademyProductionStudio(props) {

  const [batchOpen, setBatchOpen] = React.useState(false);

  return (
    <div>

      <div style={{
        display: "flex",
        justifyContent: "flex-end",
        padding: "12px 0",
        gap: 10
      }}>

        <button
          onClick={() => setBatchOpen(false)}
          style={{
            padding: "12px 18px",
            borderRadius: 9,
            border: "1px solid #d5b36a",
            background: batchOpen ? "#fff" : "#101d35",
            color: batchOpen ? "#101d35" : "#fff",
            cursor: "pointer"
          }}
        >
          Lesson Production
        </button>

        <button
          onClick={() => setBatchOpen(true)}
          style={{
            padding: "12px 18px",
            borderRadius: 9,
            border: "1px solid #d5b36a",
            background: batchOpen ? "#101d35" : "#d5b36a",
            color: batchOpen ? "#fff" : "#101d35",
            cursor: "pointer",
            fontWeight: 700
          }}
        >
          Batch Production
        </button>

      </div>

      <div hidden={batchOpen}>
        <AcademyProductionWorkspace {...props}/>
      </div>

      {batchOpen && <BatchProductionStudio/>}

    </div>
  );
}
