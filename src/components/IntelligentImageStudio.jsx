import {useState,useEffect,useRef} from "react";

import {
    WandSparkles,
    Scan,
    ImagePlus,
    Maximize,
    Sparkles,
    Upload,
    Download,
    Check,
    LoaderCircle,
    ArrowRight,
    Image as ImageIcon,
} from "lucide-react";

import {
    mediaAPI,
    imageAPI,
    intelligentImageAPI,
} from "../services/api";

import "./IntelligentImageStudio.css";

const tools = [
    {
        id:"remove-background",
        name:"Remove background",
        description:"Isolate the subject with AI.",
        Icon:Scan,
    },
    {
        id:"replace-background",
        name:"Replace background",
        description:"Create a new solid-color background.",
        Icon:ImagePlus,
    },
    {
        id:"upscale",
        name:"Upscale image",
        description:"Increase resolution with resampling.",
        Icon:Maximize,
    },
    {
        id:"enhance",
        name:"Auto enhance",
        description:"Improve contrast, color and clarity.",
        Icon:Sparkles,
    },
];

function ImagePreview({asset,label}){

    const [url,setURL]=useState("");
    const [error,setError]=useState(false);

    useEffect(()=>{

        setURL("");
        setError(false);

        if(!asset?.id)return;

        let cancelled=false;
        let objectURL="";

        mediaAPI.file(
            `/api/media/assets/${asset.id}/file/`
        ).then(response=>{

            if(cancelled)return;

            objectURL=URL.createObjectURL(
                new Blob(
                    [response.data],
                    {type:asset.mime_type||"image/png"}
                )
            );

            setURL(objectURL);

        }).catch(()=>{
            if(!cancelled)setError(true);
        });

        return ()=>{
            cancelled=true;
            if(objectURL)URL.revokeObjectURL(objectURL);
        };

    },[asset?.id]);

    return (
        <div className="iis-preview">

            <header>
                <strong>{label}</strong>

                {asset&&(
                    <small>{asset.width} × {asset.height}</small>
                )}
            </header>

            <div className="iis-preview-stage">

                {url ? (
                    <img src={url} alt={label}/>
                ) : (
                    <div className="iis-placeholder">
                        <ImageIcon size={36}/>
                        <span>
                            {error
                                ?"Unable to load image"
                                :asset
                                    ?"Loading image..."
                                    :"No image selected"}
                        </span>
                    </div>
                )}

            </div>

        </div>
    );
}

export default function IntelligentImageStudio({
    assets=[],
    refresh,
    active=true,
}){

    const [source,setSource]=useState(null);
    const [result,setResult]=useState(null);
    const [metadata,setMetadata]=useState(null);

    const [operation,setOperation]=useState(
        "remove-background"
    );

    const [background,setBackground]=useState("#101D35");
    const [scale,setScale]=useState(2);
    const [strength,setStrength]=useState(1);

    const [busy,setBusy]=useState(false);
    const [elapsed,setElapsed]=useState(0);
    const [error,setError]=useState("");
    const [message,setMessage]=useState("");

    const input=useRef(null);

    const images=assets.filter(
        item=>item.asset_type==="image"
    );

    useEffect(()=>{

        if(!busy)return;

        const start=Date.now();

        setElapsed(0);

        const timer=setInterval(()=>{
            setElapsed(
                Math.floor((Date.now()-start)/1000)
            );
        },1000);

        return ()=>clearInterval(timer);

    },[busy]);

    function selectSource(asset){

        setSource(asset);
        setResult(null);
        setMetadata(null);
        setError("");
        setMessage("");
    }

    async function upload(file){

        if(!file||busy)return;

        if(!window.confirm(
            "Confirm that you have permission to edit this image."
        ))return;

        setBusy(true);
        setError("");

        try{

            const response=await imageAPI.upload(file);

            selectSource({
                ...response.data,
                mime_type:"image/png",
            });

            await refresh?.();

        }catch(err){

            setError(
                err.response?.data?.detail||
                "Unable to upload image."
            );

        }finally{
            setBusy(false);
        }
    }

    async function process(){

        if(!source||busy)return;

        setBusy(true);
        setError("");
        setMessage("");
        setResult(null);
        setMetadata(null);

        try{

            const response=await intelligentImageAPI.process({
                asset_id:source.id,
                operation,
                background,
                scale,
                strength,
            });

            setResult(response.data.asset);
            setMetadata(response.data.result);

            setMessage(
                "Processing complete. Saved to Media Library."
            );

            await refresh?.();

        }catch(err){

            setError(
                err.response?.data?.detail||
                "Image processing failed."
            );

        }finally{
            setBusy(false);
        }
    }

    async function download(){

        if(!result)return;

        try{

            const response=await mediaAPI.file(
                result.file_url
            );

            const url=URL.createObjectURL(response.data);

            const anchor=document.createElement("a");

            anchor.href=url;
            anchor.download=result.original_filename;

            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();

            setTimeout(()=>{
                URL.revokeObjectURL(url);
            },60000);

        }catch{
            setError("Unable to download processed image.");
        }
    }

    const oversized=operation==="upscale"&&source&&(
        source.width*scale>4096||
        source.height*scale>4096||
        source.width*source.height*scale*scale>16000000
    );

    return (
        <div className="iis-root">

            <input
                type="file"
                hidden
                ref={input}
                accept="image/png,image/jpeg,image/webp"
                onChange={e=>{
                    upload(e.target.files?.[0]);
                    e.target.value="";
                }}
            />

            <header className="iis-header">

                <div className="iis-brand">
                    <WandSparkles size={30}/>
                    <div>
                        <small>AB INTELLIGENT CREATIVE ENGINE</small>
                        <h2>Intelligent Image Studio</h2>
                        <p>Transform images with local processing.</p>
                    </div>
                </div>

                <button
                    disabled={busy}
                    onClick={()=>input.current.click()}
                >
                    <Upload size={17}/> Import image
                </button>

            </header>

            {error&&(
                <div className="iis-error">{String(error)}</div>
            )}

            {message&&(
                <div className="iis-success">
                    <Check size={17}/> {message}
                </div>
            )}

            <div className="iis-layout">

                <aside className="iis-tools">

                    <h3>Intelligent tools</h3>

                    {tools.map(({id,name,description,Icon})=>(
                        <button
                            key={id}
                            disabled={busy}
                            className={operation===id?"active":""}
                            onClick={()=>setOperation(id)}
                        >
                            <Icon size={24}/>
                            <div>
                                <strong>{name}</strong>
                                <small>{description}</small>
                            </div>
                        </button>
                    ))}

                </aside>

                <main className="iis-main">

                    <div className="iis-comparison">

                        <ImagePreview
                            asset={source}
                            label="Original image"
                        />

                        <ImagePreview
                            asset={result}
                            label="Processed image"
                        />

                    </div>

                    {busy&&(
                        <div className="iis-processing">
                            <LoaderCircle size={26}/>
                            <div>
                                <strong>Processing image</strong>
                                <small>
                                    {elapsed}s elapsed.
                                    Please keep this workspace open.
                                </small>
                            </div>
                        </div>
                    )}

                    {result&&(
                        <div className="iis-result">

                            <div>
                                <strong>Processing complete</strong>
                                <small>
                                    {result.width} × {result.height}
                                    {" · "}
                                    {(result.file_size/1024).toFixed(1)} KB
                                    {" · "}
                                    {metadata?.has_transparency
                                        ?"Transparent PNG"
                                        :"PNG"}
                                </small>
                            </div>

                            <button onClick={download}>
                                <Download size={17}/> Download
                            </button>

                            <button
                                disabled={busy}
                                onClick={()=>selectSource(result)}
                            >
                                Continue editing
                                <ArrowRight size={17}/>
                            </button>

                        </div>
                    )}

                </main>

                <aside className="iis-inspector">

                    <h3>Processing settings</h3>

                    <label>Source image</label>

                    <select
                        value={source?.id||""}
                        disabled={busy}
                        onChange={e=>{
                            const item=images.find(
                                a=>a.id===e.target.value
                            );
                            if(item)selectSource(item);
                        }}
                    >
                        <option value="">Choose from Media Library</option>

                        {source&&!images.some(a=>a.id===source.id)&&(
                            <option value={source.id}>{source.title}</option>
                        )}

                        {images.map(item=>(
                            <option key={item.id} value={item.id}>
                                {item.title}
                            </option>
                        ))}
                    </select>

                    {operation==="remove-background"&&(
                        <p>
                            The U²-Net model identifies the main
                            subject and removes the surrounding
                            background.
                        </p>
                    )}

                    {operation==="replace-background"&&(
                        <>
                            <label>New background color</label>

                            <input
                                type="color"
                                value={background}
                                disabled={busy}
                                onChange={e=>setBackground(e.target.value)}
                            />

                            <div className="iis-swatches">
                                {[
                                    "#101D35",
                                    "#D5B36A",
                                    "#FFFFFF",
                                    "#000000",
                                    "#F2F4F7",
                                    "#2563EB",
                                ].map(color=>(
                                    <button
                                        key={color}
                                        title={color}
                                        disabled={busy}
                                        style={{background:color}}
                                        onClick={()=>setBackground(color)}
                                    />
                                ))}
                            </div>
                        </>
                    )}

                    {operation==="upscale"&&(
                        <>
                            <label>Upscale factor</label>

                            <div className="iis-scales">

                                {[2,3,4].map(value=>(
                                    <button
                                        key={value}
                                        disabled={busy}
                                        className={scale===value?"active":""}
                                        onClick={()=>setScale(value)}
                                    >
                                        {value}×
                                    </button>
                                ))}

                            </div>

                            {source&&(
                                <p>
                                    Output: {source.width*scale}
                                    {" × "}
                                    {source.height*scale}
                                </p>
                            )}

                            {oversized&&(
                                <p className="iis-warning">
                                    Output exceeds the 4096px
                                    dimension or 16MP pixel limit.
                                </p>
                            )}
                        </>
                    )}

                    {operation==="enhance"&&(
                        <>
                            <label>
                                Enhancement strength
                                {" · "}
                                {Math.round(strength*100)}%
                            </label>

                            <input
                                type="range"
                                min="0"
                                max="2"
                                step=".05"
                                value={strength}
                                disabled={busy}
                                onChange={e=>setStrength(Number(e.target.value))}
                            />
                        </>
                    )}

                    <button
                        className="iis-gold"
                        disabled={!source||busy||oversized}
                        onClick={process}
                    >
                        {busy
                            ?<LoaderCircle size={18}/>
                            :<WandSparkles size={18}/>}
                        {busy?"Processing...":"Process image"}
                    </button>

                    <div className="iis-information">
                        <Check size={16}/>
                        <span>Original image preserved</span>
                        <Check size={16}/>
                        <span>Automatic Media Library saving</span>
                        <Check size={16}/>
                        <span>Local image processing</span>
                    </div>

                </aside>

            </div>

        </div>
    );
}
