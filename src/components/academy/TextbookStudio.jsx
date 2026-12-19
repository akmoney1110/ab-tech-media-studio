import PublicationStudio from "./PublicationStudio.jsx";
import PresentationStudio from "./PresentationStudio.jsx";
import AutomaticTextbook from "./AutomaticTextbook";
import React,{
    useState,
    useEffect,
    useRef
} from "react";

import {
    BookOpen,
    FileText,
    Plus,
    Save,
    Eye,
    Download,
    Upload,
    ArrowUp,
    ArrowDown,
    Trash2,
    Copy,
    History,
    Image as ImageIcon,
    X
} from "lucide-react";

import {
    documentAPI,
    mediaAPI
} from "../../services/api";

import "./TextbookStudio.css";


const newSection=()=>({
    title:"New concept",
    body:"",
    visual_direction:"",
    caption:"",
    examples:[],
    activities:[]
});

const lines=value=>
    value.split("\n").filter(line=>line.trim());

const errorMessage=error=>
    error?.response?.data?.detail ||
    error.message ||
    "Unable to complete the operation.";


function Illustration({
    document,
    index,
    reference,
    assets
}){

    const [url,setUrl]=useState("");

    useEffect(()=>{

        let active=true;
        let objectURL="";

        setUrl("");

        if(!reference)return;

        const request=reference.kind==="asset"
            ?mediaAPI.file(
                `/api/media/assets/${reference.id}/file/`
            )
            :documentAPI.illustration(
                document.id,index
            );

        request.then(response=>{

            if(!active)return;

            const asset=assets.find(
                item=>item.id===reference.id
            );

            const blob=new Blob(
                [response.data],
                {
                    type:reference.kind==="cache"
                        ?"image/png"
                        :(asset?.mime_type||"image/png")
                }
            );

            objectURL=URL.createObjectURL(blob);

            setUrl(objectURL);

        }).catch(()=>{});

        return ()=>{

            active=false;

            if(objectURL)
                URL.revokeObjectURL(objectURL);
        };

    },[
        document.id,
        document.revision,
        index,
        reference?.kind,
        reference?.id,
        reference?.fingerprint
    ]);

    return url
        ?<img
            className="tbs-illustration"
            src={url}
            alt="Educational illustration"
        />
        :<div className="tbs-image-placeholder">
            <ImageIcon size={34}/>
            <span>
                {reference
                    ?"Save or reload to preview illustration"
                    :"No illustration selected"}
            </span>
        </div>;
}


export default function TextbookStudio({
    project,
    assets=[],
    initialDocumentId=null,
    onDirtyChange=null
}){

    const [documents,setDocuments]=useState([]);
    const [document,setDocument]=useState(null);
    const [selected,setSelected]=useState("intro");
    const [dirty,setDirty]=useState(false);
    const [busy,setBusy]=useState(false);
    const [message,setMessage]=useState("");
    const [error,setError]=useState("");
    const [versions,setVersions]=useState([]);
    const [exports,setExports]=useState([]);
    const [preview,setPreview]=useState("");
    const [historyOpen,setHistoryOpen]=useState(false);

    const importRef=useRef(null);

    // CENTRAL_LIBRARY_INTEGRATION_V2

    useEffect(()=>{
        onDirtyChange?.(dirty);
    },[dirty,onDirtyChange]);

    useEffect(()=>{
        if(initialDocumentId){
            openDocument(initialDocumentId);
        }
    },[project.id,initialDocumentId]);


    const images=assets.filter(
        asset=>asset.asset_type==="image"
    );

    useEffect(()=>{

        let active=true;

        documentAPI.list(project.id)
            .then(response=>{
                if(active)setDocuments(response.data);
            })
            .catch(error=>{
                if(active)setError(errorMessage(error));
            });

        return ()=>{active=false};

    },[project.id]);

    useEffect(()=>{

        return ()=>{
            if(preview)
                URL.revokeObjectURL(preview);
        };

    },[preview]);

    useEffect(()=>{

        if(!dirty)return;

        const prevent=event=>{
            event.preventDefault();
            event.returnValue="";
        };

        window.addEventListener(
            "beforeunload",prevent
        );

        return ()=>window.removeEventListener(
            "beforeunload",prevent
        );

    },[dirty]);


    async function run(action){

        setBusy(true);
        setError("");
        setMessage("");

        try{
            await action();
        }catch(error){
            setError(errorMessage(error));
        }finally{
            setBusy(false);
        }
    }


    function change(values){

        setDocument(current=>({
            ...current,
            ...values
        }));

        setDirty(true);
    }


    function changeContent(values){

        change({
            content:{
                ...document.content,
                ...values
            }
        });
    }


    function changeSection(index,values){

        changeContent({
            sections:document.content.sections.map(
                (section,i)=>i===index
                    ?{...section,...values}
                    :section
            )
        });
    }


    function changeIllustration(index,reference){

        const illustrations={
            ...document.illustrations
        };

        if(reference)
            illustrations[index]=reference;
        else
            delete illustrations[index];

        change({illustrations});
    }


    function rearrange(order){

        const sections=order.map(
            index=>document.content.sections[index]
        );

        const illustrations={};

        order.forEach((oldIndex,newIndex)=>{

            if(document.illustrations[oldIndex])
                illustrations[newIndex]=
                    document.illustrations[oldIndex];
        });

        change({
            content:{
                ...document.content,
                sections
            },
            illustrations
        });
    }


    function moveSection(index,direction){

        const target=index+direction;

        const order=document.content.sections.map(
            (_,i)=>i
        );

        if(target<0||target>=order.length)return;

        [order[index],order[target]]=[
            order[target],order[index]
        ];

        rearrange(order);

        setSelected(target);
    }


    function addSection(){

        if(document.content.sections.length>=40)return;

        const index=document.content.sections.length;

        changeContent({
            sections:[
                ...document.content.sections,
                newSection()
            ]
        });

        setSelected(index);
    }


    function duplicateSection(index){

        if(document.content.sections.length>=40)return;

        const order=document.content.sections.map(
            (_,i)=>i
        );

        order.splice(index+1,0,index);

        rearrange(order);

        setSelected(index+1);
    }


    function deleteSection(index){

        if(!window.confirm("Remove this section?"))return;

        rearrange(
            document.content.sections
                .map((_,i)=>i)
                .filter(i=>i!==index)
        );

        setSelected("intro");
    }


    async function openDocument(id){

        if(dirty&&!window.confirm(
            "Discard unsaved textbook changes?"
        ))return;

        await run(async()=>{

            const response=await documentAPI.detail(id);

            setDocument(response.data);
            setDirty(false);
            setSelected("intro");
            setPreview("");
            setVersions([]);

            const history=await documentAPI.exports(id);

            setExports(history.data);
        });
    }


    async function createDocument(data={}){

        if(dirty&&!window.confirm(
            "Discard unsaved textbook changes?"
        ))return;

        await run(async()=>{

            const response=await documentAPI.create(
                project.id,data
            );

            setDocument(response.data);
            setDocuments(previous=>[
                response.data,...previous
            ]);
            setDirty(false);
            setSelected("intro");
            setExports([]);
            setVersions([]);
            setPreview("");
            setMessage("Textbook created.");
        });
    }


    async function saveDocument(){

        if(!dirty)return document;

        const response=await documentAPI.save(
            document.id,
            {
                expected_revision:document.revision,
                title:document.title,
                content:document.content,
                illustrations:document.illustrations,
                settings:document.settings
            }
        );

        setDocument(response.data);

        setDocuments(previous=>previous.map(
            item=>item.id===response.data.id
                ?response.data:item
        ));

        setDirty(false);

        setMessage("Document saved successfully.");

        return response.data;
    }


    async function importDocument(file){

        if(!file)return;

        try{

            if(file.size>2000000)
                throw new Error("JSON document is too large.");

            const data=JSON.parse(await file.text());

            const content=data.content||data;

            if(!Array.isArray(content.sections))
                throw new Error("Invalid textbook JSON.");

            const illustrations={};

            for(const item of data.illustrations||[]){

                if(
                    Number.isInteger(item.section_index)
                    && /^[a-f0-9]{64}$/.test(
                        item.fingerprint||""
                    )
                ){
                    illustrations[item.section_index]={
                        kind:"cache",
                        fingerprint:item.fingerprint
                    };
                }
            }

            await createDocument({
                title:data.title||project.title,
                content,
                illustrations
            });

        }catch(error){

            setError(errorMessage(error));
        }
    }


    async function showPDF(id){

        const response=await documentAPI.file(id);

        const blob=new Blob(
            [response.data],
            {type:"application/pdf"}
        );

        setPreview(URL.createObjectURL(blob));
    }


    async function renderPDF(){

        await run(async()=>{

            const saved=await saveDocument();

            const response=await documentAPI.render(
                saved.id,saved.revision
            );

            setExports(previous=>[
                response.data,...previous
            ]);

            await showPDF(response.data.id);

            setMessage(
                `PDF generated: ${response.data.page_count} pages.`
            );
        });
    }


    async function downloadPDF(id){

        await run(async()=>{

            const response=await documentAPI.file(id);

            downloadBlob(
                new Blob(
                    [response.data],
                    {type:"application/pdf"}
                ),
                `${document.title}.pdf`
            );
        });
    }


    function downloadBlob(blob,name){

        const url=URL.createObjectURL(blob);

        const anchor=window.document.createElement("a");

        anchor.href=url;
        anchor.download=name;
        anchor.click();

        setTimeout(
            ()=>URL.revokeObjectURL(url),3000
        );
    }


    function downloadJSON(){

        downloadBlob(
            new Blob([
                JSON.stringify({
                    title:document.title,
                    content:document.content,
                    settings:document.settings,
                    illustrations:Object.entries(
                        document.illustrations
                    ).filter(
                        ([,reference])=>
                            reference.kind==="cache"
                    ).map(([index,reference])=>({
                        section_index:Number(index),
                        fingerprint:reference.fingerprint
                    })),
                    illustration_references:
                        document.illustrations
                },null,2)
            ],{type:"application/json"}),
            `${document.title}.json`
        );
    }


    async function showHistory(){

        await run(async()=>{

            const response=await documentAPI.versions(
                document.id
            );

            setVersions(response.data);
            setHistoryOpen(true);
        });
    }


    const section=typeof selected==="number"
        ?document?.content.sections[selected]
        :null;


    return (

        <section className="tbs">

            <header className="tbs-header">

                <div className="tbs-brand">

                    <BookOpen size={38}/>

                    <div>
                        <small>FIRST TECH ACADEMY</small>
                        <h2>Textbook Publishing Studio</h2>
                        <p>Author. Illustrate. Educate.</p>
                    </div>

                </div>

                <div className="tbs-actions">

                    <button
                        disabled={busy}
                        onClick={()=>createDocument()}
                    >
                        <Plus size={16}/> New textbook
                    </button>

                    <button
                        disabled={busy}
                        onClick={()=>importRef.current.click()}
                    >
                        <Upload size={16}/> Import JSON
                    </button>

                    <input
                        ref={importRef}
                        type="file"
                        accept=".json,application/json"
                        hidden
                        onChange={event=>{
                            importDocument(event.target.files[0]);
                            event.target.value="";
                        }}
                    />

                </div>

            </header>

            {error&&<div className="aps-error">{error}</div>}

            {message&&<div className="aps-message">{message}</div>}

            
            {/* AUTOMATIC_TEXTBOOK_WORKSPACE_V1 */}

            <AutomaticTextbook
                project={project}
                onOpen={async id=>{

                    if(dirty&&!window.confirm(
                        "Discard unsaved textbook changes?"
                    ))return;

                    await run(async()=>{

                        const response=
                            await documentAPI.detail(id);

                        const history=
                            await documentAPI.exports(id);

                        const library=
                            await documentAPI.list(project.id);

                        setDocument(response.data);
                        setDocuments(library.data);
                        setExports(history.data);
                        setDirty(false);
                        setSelected("intro");
                        setPreview("");
                        setVersions([]);
                        setHistoryOpen(false);

                        setMessage(
                            "Generated textbook opened."
                        );
                    });
                }}
            />

<div className="tbs-library">

                {documents.map(item=>(
                    <button
                        key={item.id}
                        disabled={busy}
                        className={
                            document?.id===item.id?"active":""
                        }
                        onClick={()=>openDocument(item.id)}
                    >
                        <FileText size={23}/>
                        <span>
                            <strong>{item.title}</strong>
                            <small>
                                Revision {item.revision}
                            </small>
                        </span>
                    </button>
                ))}

            </div>

            {!document&&(
                <div className="tbs-empty">
                    <BookOpen size={50}/>
                    <h2>Create your educational textbook</h2>
                    <p>
                        Start a new document or import
                        an existing AI-generated textbook.
                    </p>
                </div>
            )}

            {document&&(

                <fieldset
                    className="tbs-fieldset"
                    disabled={busy}
                >

                    <div className="tbs-toolbar">

                        <span>
                            {dirty?"Unsaved changes":"Saved draft"}
                            {" · Revision "}
                            {document.revision}
                        </span>

                        <div className="tbs-actions">

                            <button
                                onClick={()=>run(saveDocument)}
                                disabled={!dirty}
                            >
                                <Save size={16}/> Save
                            </button>

                            <button onClick={showHistory}>
                                <History size={16}/> History
                            </button>

                            <button onClick={downloadJSON}>
                                <Download size={16}/> JSON
                            </button>

                            <button
                                className="aps-primary"
                                onClick={renderPDF}
                            >
                                <Eye size={16}/> Generate PDF
                            </button>

                        </div>

                    </div>

                    <div className="tbs-workspace">

                        <aside className="tbs-outline">

                            <small>DOCUMENT OUTLINE</small>

                            {[
                                ["cover","Cover & settings"],
                                ["intro","Introduction"],
                                ["objectives","Learning objectives"]
                            ].map(([key,label])=>(
                                <button
                                    key={key}
                                    className={
                                        selected===key?"active":""
                                    }
                                    onClick={()=>setSelected(key)}
                                >{label}</button>
                            ))}

                            {document.content.sections.map(
                                (item,index)=>(
                                    <button
                                        key={index}
                                        className={
                                            selected===index?"active":""
                                        }
                                        onClick={()=>setSelected(index)}
                                    >
                                        {index+1}. {item.title||"Untitled"}
                                    </button>
                                )
                            )}

                            <button onClick={addSection}>
                                <Plus size={16}/> Add section
                            </button>

                            {[
                                ["glossary","Glossary"],
                                ["summary","Lesson summary"],
                                ["revision","Revision exercises"]
                            ].map(([key,label])=>(
                                <button
                                    key={key}
                                    className={
                                        selected===key?"active":""
                                    }
                                    onClick={()=>setSelected(key)}
                                >{label}</button>
                            ))}

                        </aside>

                        <main className="tbs-paper">

                            <div className="tbs-paper-header">
                                FIRST TECH ACADEMY
                                <span>LEARNING RESOURCE</span>
                            </div>

                            <div className="tbs-paper-content">

                                {selected==="cover"&&(
                                    <>
                                        <h2>Cover & document settings</h2>

                                        <label>Textbook title
                                            <input
                                                value={document.title}
                                                onChange={e=>change({
                                                    title:e.target.value
                                                })}
                                            />
                                        </label>

                                        <label>Paper size
                                            <select
                                                value={document.settings.paper}
                                                onChange={e=>change({
                                                    settings:{
                                                        ...document.settings,
                                                        paper:e.target.value
                                                    }
                                                })}
                                            >
                                                <option>A4</option>
                                                <option>Letter</option>
                                            </select>
                                        </label>

                                        <label>Illustration profile
                                            <select
                                                value={
                                                    document.settings
                                                    .illustration_profile
                                                }
                                                onChange={e=>change({
                                                    settings:{
                                                        ...document.settings,
                                                        illustration_profile:
                                                            e.target.value
                                                    }
                                                })}
                                            >
                                                {[
                                                    "none",
                                                    "essential",
                                                    "standard",
                                                    "comprehensive",
                                                    "full"
                                                ].map(value=>(
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    >{value}</option>
                                                ))}
                                            </select>
                                        </label>

                                        <label className="tbs-check">
                                            <input
                                                type="checkbox"
                                                checked={
                                                    document.settings
                                                    .illustrated_cover
                                                }
                                                onChange={e=>change({
                                                    settings:{
                                                        ...document.settings,
                                                        illustrated_cover:
                                                            e.target.checked
                                                    }
                                                })}
                                            />
                                            Include illustration on cover
                                        </label>
                                    </>
                                )}

                                {[
                                    ["intro","introduction","Lesson introduction"],
                                    ["summary","summary","Lesson summary"]
                                ].map(([key,field,label])=>
                                    selected===key&&(
                                        <label key={key}>
                                            <h2>{label}</h2>
                                            <textarea
                                                rows={18}
                                                value={document.content[field]}
                                                onChange={e=>changeContent({
                                                    [field]:e.target.value
                                                })}
                                            />
                                        </label>
                                    )
                                )}

                                {[
                                    ["objectives","Learning objectives"],
                                    ["revision","Revision exercises"]
                                ].map(([key,label])=>
                                    selected===key&&(
                                        <label key={key}>
                                            <h2>{label}</h2>
                                            <span>One item per line</span>
                                            <textarea
                                                rows={16}
                                                defaultValue={
                                                    document.content[key]
                                                        .join("\n")
                                                }
                                                onChange={e=>changeContent({
                                                    [key]:lines(e.target.value)
                                                })}
                                            />
                                        </label>
                                    )
                                )}

                                {section&&(
                                    <React.Fragment key={selected}>

                                        <div className="tbs-actions">

                                            <button
                                                aria-label="Move section up"
                                                disabled={selected===0}
                                                onClick={()=>moveSection(
                                                    selected,-1
                                                )}
                                            ><ArrowUp size={16}/></button>

                                            <button
                                                aria-label="Move section down"
                                                disabled={
                                                    selected===
                                                    document.content.sections.length-1
                                                }
                                                onClick={()=>moveSection(
                                                    selected,1
                                                )}
                                            ><ArrowDown size={16}/></button>

                                            <button
                                                onClick={()=>duplicateSection(
                                                    selected
                                                )}
                                            ><Copy size={16}/> Duplicate</button>

                                            <button
                                                onClick={()=>deleteSection(
                                                    selected
                                                )}
                                            ><Trash2 size={16}/> Remove</button>

                                        </div>

                                        <label>Section heading
                                            <input
                                                className="tbs-section-title"
                                                value={section.title}
                                                onChange={e=>changeSection(
                                                    selected,
                                                    {title:e.target.value}
                                                )}
                                            />
                                        </label>

                                        <label>Concept explanation
                                            <textarea
                                                rows={14}
                                                value={section.body}
                                                onChange={e=>changeSection(
                                                    selected,
                                                    {body:e.target.value}
                                                )}
                                            />
                                        </label>

                                        <Illustration
                                            document={document}
                                            index={selected}
                                            reference={
                                                document.illustrations[selected]
                                            }
                                            assets={assets}
                                        />

                                        <label>Choose library illustration
                                            <select
                                                value={
                                                    document.illustrations[selected]
                                                        ?.kind==="asset"
                                                    ?document.illustrations[selected].id
                                                    :""
                                                }
                                                onChange={e=>changeIllustration(
                                                    selected,
                                                    e.target.value
                                                        ?{
                                                            kind:"asset",
                                                            id:e.target.value
                                                        }
                                                        :null
                                                )}
                                            >
                                                <option value="">
                                                    Select image
                                                </option>

                                                {images.map(image=>(
                                                    <option
                                                        key={image.id}
                                                        value={image.id}
                                                    >{image.title}</option>
                                                ))}
                                            </select>
                                        </label>

                                        <button
                                            onClick={()=>changeIllustration(
                                                selected,null
                                            )}
                                        >Remove illustration</button>

                                        <label>Illustration caption
                                            <input
                                                value={section.caption}
                                                onChange={e=>changeSection(
                                                    selected,
                                                    {caption:e.target.value}
                                                )}
                                            />
                                        </label>

                                        <label>AI illustration direction
                                            <textarea
                                                rows={4}
                                                value={section.visual_direction}
                                                onChange={e=>changeSection(
                                                    selected,
                                                    {
                                                        visual_direction:
                                                            e.target.value
                                                    }
                                                )}
                                            />
                                        </label>

                                        {[
                                            ["examples","Worked examples"],
                                            ["activities","Practical activities"]
                                        ].map(([key,label])=>(
                                            <label key={key}>
                                                {label}
                                                <span>One item per line</span>
                                                <textarea
                                                    rows={6}
                                                    defaultValue={
                                                        section[key].join("\n")
                                                    }
                                                    onChange={e=>changeSection(
                                                        selected,
                                                        {
                                                            [key]:lines(
                                                                e.target.value
                                                            )
                                                        }
                                                    )}
                                                />
                                            </label>
                                        ))}

                                    </React.Fragment>
                                )}

                                {selected==="glossary"&&(
                                    <>
                                        <h2>Technical glossary</h2>

                                        {document.content.glossary.map(
                                            (item,index)=>(
                                                <div
                                                    className="tbs-glossary"
                                                    key={index}
                                                >
                                                    {[
                                                        "term",
                                                        "definition"
                                                    ].map(field=>(
                                                        <label key={field}>
                                                            {field}
                                                            <textarea
                                                                rows={field==="term"?1:3}
                                                                value={item[field]}
                                                                onChange={e=>
                                                                    changeContent({
                                                                        glossary:
                                                                            document.content.glossary
                                                                            .map((entry,i)=>
                                                                                i===index
                                                                                ?{
                                                                                    ...entry,
                                                                                    [field]:e.target.value
                                                                                }
                                                                                :entry
                                                                            )
                                                                    })
                                                                }
                                                            />
                                                        </label>
                                                    ))}

                                                    <button
                                                        onClick={()=>changeContent({
                                                            glossary:
                                                                document.content.glossary
                                                                .filter((_,i)=>i!==index)
                                                        })}
                                                    >Remove term</button>
                                                </div>
                                            )
                                        )}

                                        <button
                                            onClick={()=>changeContent({
                                                glossary:[
                                                    ...document.content.glossary,
                                                    {term:"",definition:""}
                                                ]
                                            })}
                                        ><Plus size={16}/> Add term</button>
                                    </>
                                )}

                            </div>

                            <footer className="tbs-paper-footer">
                                Education. simplified.
                            </footer>

                        </main>

                    </div>

                    {historyOpen&&(
                        <section className="tbs-panel">

                            <div className="tbs-actions">
                                <h3>Document revision history</h3>
                                <button onClick={()=>setHistoryOpen(false)}>
                                    <X size={16}/> Close
                                </button>
                            </div>

                            {versions.map(version=>(
                                <div
                                    className="tbs-history-row"
                                    key={version.revision}
                                >
                                    <span>
                                        Revision {version.revision}
                                        {" · "}
                                        {new Date(
                                            version.created_at
                                        ).toLocaleString()}
                                    </span>

                                    <button
                                        onClick={()=>{
                                            if(window.confirm(
                                                "Restore this revision as a new draft?"
                                            )){
                                                change({
                                                    ...version.snapshot,
                                                    status:"draft"
                                                });
                                                setSelected("intro");
                                                setHistoryOpen(false);
                                            }
                                        }}
                                    >Restore</button>
                                </div>
                            ))}

                        </section>
                    )}

                    <section className="tbs-panel">

                        <h3>Generated PDF documents</h3>

                        {exports.map(item=>(
                            <div
                                className="tbs-history-row"
                                key={item.id}
                            >
                                <span>
                                    Revision {item.source_revision}
                                    {" · "}
                                    {item.page_count} pages
                                    {" · "}
                                    {(item.file_size/1024).toFixed(0)} KB
                                </span>

                                <div className="tbs-actions">

                                    <button
                                        onClick={()=>run(
                                            ()=>showPDF(item.id)
                                        )}
                                    ><Eye size={16}/> Preview</button>

                                    <button
                                        onClick={()=>downloadPDF(item.id)}
                                    ><Download size={16}/> PDF</button>

                                </div>
                            </div>
                        ))}

                    </section>

                    {preview&&(
                        <section className="tbs-panel">

                            <div className="tbs-actions">

                                <h3>Rendered PDF preview</h3>

                                <button
                                    onClick={()=>setPreview("")}
                                ><X size={16}/> Close</button>

                            </div>

                            <iframe
                                className="tbs-pdf-preview"
                                title="Educational PDF preview"
                                src={preview}
                            />

                        </section>
                    )}

                

                    <PresentationStudio
                        key={`PresentationStudio-${document.id}-${document.revision}`}
                        document={document}
                        dirty={dirty}
                    />


                    <PublicationStudio
                        key={`PublicationStudio-${document.id}-${document.revision}`}
                        document={document}
                        dirty={dirty}
                    />

                </fieldset>
            )}

            {busy&&(
                <div className="tbs-working">
                    Processing document. Please wait...
                </div>
            )}

        </section>
    );
}
