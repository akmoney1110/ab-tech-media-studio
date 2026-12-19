import React,{
    useState,
    useEffect,
    useRef
} from "react";

import {
    LibraryBig,
    BookOpen,
    GraduationCap,
    BriefcaseBusiness,
    FileText,
    Search,
    Eye,
    Pencil,
    Download,
    History,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    X,
    LoaderCircle
} from "lucide-react";

import {
    educationalLibraryAPI,
    documentAPI
} from "../../services/api";

import "./EducationalLibrary.css";


function formatBytes(bytes){

    if(!bytes)return "0 KB";

    if(bytes<1024*1024){
        return `${Math.round(bytes/1024)} KB`;
    }

    return `${(bytes/1024/1024).toFixed(2)} MB`;
}


export default function EducationalLibrary({
    onEdit
}){

    const [search,setSearch]=useState("");
    const [programme,setProgramme]=useState("");

    // ADVANCED_CURRICULUM_FILTERS_V1

    const [form,setForm]=useState("");
    const [term,setTerm]=useState("");
    const [course,setCourse]=useState("");

    const [status,setStatus]=useState("");
    const [ordering,setOrdering]=useState("recent");
    const [page,setPage]=useState(1);
    const [refreshKey,setRefreshKey]=useState(0);

    const [data,setData]=useState({
        results:[],
        statistics:{},
        count:0
    });

    const [loading,setLoading]=useState(true);
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState("");

    const [preview,setPreview]=useState(null);
    const [history,setHistory]=useState(null);

    const previewURL=useRef(null);


    useEffect(()=>{

        let cancelled=false;

        setLoading(true);
        setError("");

        const timer=setTimeout(async()=>{

            try{

                const response=
                    await educationalLibraryAPI.list({
                        search,
                        programme,
                        form,
                        term,
                        course,
                        status,
                        ordering,
                        page,
                        page_size:24
                    });

                if(!cancelled){
                    setData(response.data);
                }

            }catch(error){

                if(!cancelled){
                    setError(
                        error?.response?.data?.detail
                        || "Unable to load educational library."
                    );
                }

            }finally{

                if(!cancelled){
                    setLoading(false);
                }
            }

        },300);

        return ()=>{
            cancelled=true;
            clearTimeout(timer);
        };

    },[
        search,
        programme,
        form,
        term,
        course,
        status,
        ordering,
        page,
        refreshKey
    ]);


    useEffect(()=>{

        return ()=>{

            if(previewURL.current){
                URL.revokeObjectURL(
                    previewURL.current
                );
            }
        };

    },[]);


    function closePreview(){

        if(previewURL.current){

            URL.revokeObjectURL(
                previewURL.current
            );

            previewURL.current=null;
        }

        setPreview(null);
    }


    async function pdf(document,download=false){

        if(!document.latest_export||busy)return;

        setBusy(true);
        setError("");

        try{

            const response=await documentAPI.file(
                document.latest_export.id
            );

            const blob=new Blob(
                [response.data],
                {type:"application/pdf"}
            );

            const signature=await blob
                .slice(0,5).text();

            if(signature!=="%PDF-"){
                throw new Error(
                    "Invalid PDF response."
                );
            }

            const url=URL.createObjectURL(blob);

            if(download){

                const link=documentElement(
                    url,
                    document.title
                );

                window.document.body.appendChild(
                    link
                );

                link.click();
                link.remove();

                setTimeout(()=>{
                    URL.revokeObjectURL(url);
                },60000);

            }else{

                closePreview();

                previewURL.current=url;

                setPreview({
                    title:document.title,
                    url,
                    current:document.latest_export.current
                });
            }

        }catch(error){

            setError(
                error?.message
                || "Unable to retrieve PDF."
            );

        }finally{
            setBusy(false);
        }
    }


    function documentElement(url,title){

        const link=window.document.createElement("a");

        link.href=url;

        link.download=
            title.replace(/[^\w\s-]/g,"")
            +".pdf";

        return link;
    }


    async function showHistory(document){

        setBusy(true);
        setError("");

        try{

            const response=
                await documentAPI.versions(
                    document.id
                );

            setHistory({
                title:document.title,
                versions:response.data
            });

        }catch{

            setError(
                "Unable to load document history."
            );

        }finally{
            setBusy(false);
        }
    }


    const statistics=data.statistics||{};

    const cards=[
        {
            icon:BookOpen,
            title:"Total textbooks",
            value:statistics.total||0
        },
        {
            icon:GraduationCap,
            title:"Academic textbooks",
            value:statistics.academic||0
        },
        {
            icon:BriefcaseBusiness,
            title:"Professional textbooks",
            value:statistics.professional||0
        },
        {
            icon:FileText,
            title:"PDF exports",
            value:statistics.pdf_exports||0
        }
    ];


    return(

        <section className="edl">

            <header className="edl-hero">

                <div className="edl-hero-icon">
                    <LibraryBig size={36}/>
                </div>

                <div>
                    <small>FIRST TECH ACADEMY</small>
                    <h1>Educational Library</h1>
                    <p>
                        Institutional knowledge,
                        textbooks and publishing resources.
                    </p>
                </div>

                <button
                    onClick={()=>setRefreshKey(v=>v+1)}
                >
                    <RefreshCw size={17}/>
                    Refresh library
                </button>

            </header>

            <div className="edl-stats">

                {cards.map(item=>(
                    <article key={item.title}>
                        <item.icon size={23}/>
                        <strong>{item.value}</strong>
                        <span>{item.title}</span>
                    </article>
                ))}

            </div>

            <div className="edl-toolbar">

                <label className="edl-search">

                    <Search size={20}/>

                    <input
                        placeholder="Search textbooks, courses, lessons..."
                        value={search}
                        onChange={e=>{
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                    />

                </label>

                <select
                    aria-label="Programme"
                    value={programme}
                    onChange={e=>{
                        setProgramme(e.target.value);
                        setForm("");
                        setTerm("");
                        setCourse("");
                        setPage(1);
                    }}
                >
                    <option value="">All programmes</option>
                    <option value="academic">Academic</option>
                    <option value="professional">Professional</option>
                </select>

                <select
                    aria-label="Document status"
                    value={status}
                    onChange={e=>{
                        setStatus(e.target.value);
                        setPage(1);
                    }}
                >
                    <option value="">All statuses</option>
                    <option value="draft">Draft</option>
                    <option value="review">Under review</option>
                    <option value="approved">Approved</option>
                </select>

                <select
                    aria-label="Sort documents"
                    value={ordering}
                    onChange={e=>{
                        setOrdering(e.target.value);
                        setPage(1);
                    }}
                >
                    <option value="recent">Recently updated</option>
                    <option value="oldest">Oldest first</option>
                    <option value="title">Title A–Z</option>
                </select>

            </div>

            <div className="edl-toolbar">

                {programme!=="professional"&&(
                    <>

                        <input
                            aria-label="Academic form"
                            placeholder="Form, e.g. Form 1"
                            value={form}
                            onChange={e=>{
                                setForm(e.target.value);
                                setPage(1);
                            }}
                        />

                        <select
                            aria-label="Academic term"
                            value={term}
                            onChange={e=>{
                                setTerm(e.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">All terms</option>
                            <option value="Term 1">Term 1</option>
                            <option value="Term 2">Term 2</option>
                            <option value="Term 3">Term 3</option>
                        </select>

                    </>
                )}

                {programme!=="academic"&&(

                    <input
                        aria-label="Professional course"
                        placeholder="Exact course name"
                        value={course}
                        onChange={e=>{
                            setCourse(e.target.value);
                            setPage(1);
                        }}
                    />

                )}

                <button onClick={()=>{

                    setSearch("");
                    setProgramme("");
                    setStatus("");
                    setForm("");
                    setTerm("");
                    setCourse("");
                    setOrdering("recent");
                    setPage(1);

                }}>
                    <X size={16}/>
                    Clear filters
                </button>

            </div>

            {error&&(
                <div className="edl-error">
                    {error}
                </div>
            )}

            <div className="edl-results-heading">

                <strong>Educational documents</strong>

                <span>
                    {data.count} documents
                </span>

            </div>

            {loading?(
                <div className="edl-empty">
                    <LoaderCircle className="edl-spin"/>
                    Loading educational library...
                </div>
            ):!data.results.length?(
                <div className="edl-empty">
                    <BookOpen size={44}/>
                    <h3>No matching documents</h3>
                    <p>
                        Generated textbooks will
                        automatically appear here.
                    </p>
                </div>
            ):(
                <div className="edl-grid">

                    {data.results.map(document=>(

                        <article
                            className="edl-document"
                            key={document.id}
                        >

                            <div className="edl-cover">

                                <div className="edl-cover-book">

                                    <GraduationCap size={32}/>

                                    <small>
                                        FIRST TECH ACADEMY
                                    </small>

                                    <h3>{document.title}</h3>

                                    <span>
                                        {document.form
                                            ||document.course
                                            ||"Educational textbook"}
                                    </span>

                                    <i>Education. simplified.</i>

                                </div>

                                <span className={
                                    `edl-status ${document.status}`
                                }>
                                    {document.status}
                                </span>

                            </div>

                            <div className="edl-document-body">

                                <small className="edl-programme">
                                    {document.programme}
                                    {" · Revision "}
                                    {document.revision}
                                </small>

                                <h3>{document.title}</h3>

                                <p>
                                    {[
                                        document.form,
                                        document.term,
                                        document.course,
                                        document.module
                                    ].filter(Boolean).join(" · ")}
                                </p>

                                <div className="edl-metadata">

                                    <span>
                                        {document.section_count}
                                        {" sections"}
                                    </span>

                                    <span>
                                        {document.illustration_count}
                                        {" illustrations"}
                                    </span>

                                    <span>
                                        {document.latest_export
                                            ?.page_count||0}
                                        {" pages"}
                                    </span>

                                    <span>
                                        {formatBytes(
                                            document.latest_export
                                                ?.file_size
                                        )}
                                    </span>

                                </div>

                                {document.latest_export
                                    &&!document.latest_export.current
                                    &&(
                                        <div className="edl-stale">
                                            PDF is from an older revision.
                                        </div>
                                    )}

                                <div className="edl-actions">

                                    <button
                                        disabled={
                                            busy
                                            ||!document.latest_export
                                        }
                                        onClick={()=>pdf(document)}
                                    >
                                        <Eye size={16}/>
                                        Preview
                                    </button>

                                    <button
                                        onClick={()=>onEdit(
                                            document
                                        )}
                                    >
                                        <Pencil size={16}/>
                                        Edit
                                    </button>

                                    <button
                                        disabled={
                                            busy
                                            ||!document.latest_export
                                        }
                                        onClick={()=>pdf(
                                            document,true
                                        )}
                                    >
                                        <Download size={16}/>
                                        PDF
                                    </button>

                                    <button
                                        disabled={busy}
                                        onClick={()=>showHistory(
                                            document
                                        )}
                                    >
                                        <History size={16}/>
                                        History
                                    </button>

                                </div>

                            </div>

                        </article>

                    ))}

                </div>
            )}

            <footer className="edl-pagination">

                <button
                    disabled={page<=1||loading}
                    onClick={()=>setPage(p=>p-1)}
                >
                    <ChevronLeft size={18}/>
                    Previous
                </button>

                <span>
                    Page {page} of {
                        Math.max(
                            1,Math.ceil(data.count/24)
                        )
                    }
                </span>

                <button
                    disabled={!data.next||loading}
                    onClick={()=>setPage(p=>p+1)}
                >
                    Next
                    <ChevronRight size={18}/>
                </button>

            </footer>

            {preview&&(

                <div className="edl-modal">

                    <section>

                        <header>

                            <div>
                                <strong>{preview.title}</strong>
                                {!preview.current&&(
                                    <p>
                                        Previewing an older revision.
                                    </p>
                                )}
                            </div>

                            <button onClick={closePreview}>
                                <X size={22}/>
                            </button>

                        </header>

                        <iframe
                            title={preview.title}
                            src={preview.url}
                        />

                    </section>

                </div>

            )}

            {history&&(

                <div className="edl-modal">

                    <section className="edl-history">

                        <header>

                            <strong>{history.title}</strong>

                            <button
                                onClick={()=>setHistory(null)}
                            >
                                <X size={22}/>
                            </button>

                        </header>

                        <h3>Document revision history</h3>

                        {history.versions.map(version=>(

                            <article key={version.revision}>

                                <History size={21}/>

                                <div>
                                    <strong>
                                        Revision {version.revision}
                                    </strong>
                                    <p>
                                        {new Date(
                                            version.created_at
                                        ).toLocaleString()}
                                    </p>
                                </div>

                                <span>
                                    {
                                        version.snapshot
                                            ?.content
                                            ?.sections
                                            ?.length||0
                                    } sections
                                </span>

                            </article>

                        ))}

                    </section>

                </div>

            )}

        </section>

    );
}
