import {useState,useEffect,useRef} from "react";

import {
    Download,
    Printer,
    Image,
    Package,
    X,
    LoaderCircle,
    Check,
    Upload,
    FileText,
} from "lucide-react";

import {
    PRINT_PRESETS,
    pixels,
    safeName,
    downloadBlob,
    exportRaster,
    exportSVG,
    exportPrintPDF,
    exportPrintingSheet,
    exportBatch,
    sheetLayout,
    rasterize,
} from "./exportEngine";

import {imageAPI} from "../../../services/api";

import "./ExportCentre.css";

export default function ExportCentre({
    canvas,
    dimensions,
    title,
    refresh,
    onClose,
}){

    const [mode,setMode]=useState("digital");
    const [format,setFormat]=useState("png");

    const [width,setWidth]=useState(dimensions.width);
    const [height,setHeight]=useState(dimensions.height);

    const [preset,setPreset]=useState("business");

    const [widthMM,setWidthMM]=useState(85);
    const [heightMM,setHeightMM]=useState(55);

    const [dpi,setDpi]=useState(300);
    const [bleed,setBleed]=useState(3);

    const [marks,setMarks]=useState(true);
    const [transparent,setTransparent]=useState(false);

    const [quality,setQuality]=useState(.95);
    const [fit,setFit]=useState("contain");
    const [locked,setLocked]=useState(true);

    const [formats,setFormats]=useState([
        "png","jpeg","webp","pdf",
    ]);

    const [preview,setPreview]=useState("");
    const [backImage,setBackImage]=useState(null);
    const [backName,setBackName]=useState("");

    const [busy,setBusy]=useState(false);
    const [error,setError]=useState("");
    const [message,setMessage]=useState("");

    const backInput=useRef(null);

    useEffect(()=>{

        try{

            const ratio=Math.min(
                1,
                1000/dimensions.width,
                700/dimensions.height
            );

            const output=rasterize(
                canvas,
                dimensions,
                Math.max(1,Math.round(dimensions.width*ratio)),
                Math.max(1,Math.round(dimensions.height*ratio)),
                {transparent}
            );

            setPreview(output.toDataURL("image/png"));

        }catch(err){
            setError(err.message);
        }

    },[canvas,transparent,dimensions.width,dimensions.height]);

    function selectPreset(id){

        setPreset(id);

        const item=PRINT_PRESETS.find(
            value=>value.id===id
        );

        if(item){

            setWidthMM(item.width);
            setHeightMM(item.height);
        }
    }

    function changeWidth(value){

        setWidth(value);

        if(locked){

            setHeight(Math.round(
                value*dimensions.height/dimensions.width
            ));
        }
    }

    function changeHeight(value){

        setHeight(value);

        if(locked){

            setWidth(Math.round(
                value*dimensions.width/dimensions.height
            ));
        }
    }

    function options(){

        return {
            title,
            format,
            width:Number(width),
            height:Number(height),
            widthMM:Number(widthMM),
            heightMM:Number(heightMM),
            dpi:Number(dpi),
            bleed:Number(bleed),
            cropMarks:marks,
            transparent,
            quality,
            fit,
            formats,
        };
    }

    async function loadBack(file){

        if(!file)return;

        setError("");

        try{

            if(
                !["image/png","image/jpeg","image/webp"]
                    .includes(file.type)||
                file.size>20*1024*1024
            ){
                throw new Error(
                    "Select a PNG, JPEG or WebP image below 20MB."
                );
            }

            const bitmap=await createImageBitmap(file);

            try{

                if(bitmap.width*bitmap.height>16000000){
                    throw new Error("Back design exceeds 16MP.");
                }

                const w=pixels(
                    Number(widthMM)+2*Number(bleed),dpi
                );

                const h=pixels(
                    Number(heightMM)+2*Number(bleed),dpi
                );

                if(
                    w>8192||h>8192||
                    w*h>32000000
                ){
                    throw new Error("Back design is too large.");
                }

                const output=document.createElement("canvas");

                output.width=w;
                output.height=h;

                const ctx=output.getContext("2d");

                ctx.fillStyle="#FFFFFF";
                ctx.fillRect(0,0,w,h);

                const ratio=Math.min(
                    w/bitmap.width,
                    h/bitmap.height
                );

                ctx.drawImage(
                    bitmap,
                    (w-bitmap.width*ratio)/2,
                    (h-bitmap.height*ratio)/2,
                    bitmap.width*ratio,
                    bitmap.height*ratio
                );

                setBackImage(output.toDataURL("image/png"));
                setBackName(file.name);

            }finally{
                bitmap.close();
            }

        }catch(err){
            setError(err.message);
        }
    }

    async function runExport(save=false){

        if(busy)return;

        setBusy(true);
        setError("");
        setMessage("");

        try{

            const config=options();
            const name=safeName(title);

            let blob;
            let extension;

            if(save){

                blob=await exportRaster(
                    canvas,
                    dimensions,
                    {...config,format:"png"}
                );

                const file=new File(
                    [blob],
                    `${name}.png`,
                    {type:"image/png"}
                );

                await imageAPI.upload(file);

                await refresh?.();

                setMessage("Image saved to Media Library.");

                return;
            }

            if(mode==="digital"){

                if(format==="svg"){

                    blob=exportSVG(
                        canvas,dimensions,transparent
                    );

                    extension="svg";

                }else{

                    blob=await exportRaster(
                        canvas,dimensions,config
                    );

                    extension=format==="jpeg"?"jpg":format;
                }

            }else if(mode==="print"){

                blob=exportPrintPDF(
                    canvas,dimensions,config
                );

                extension="pdf";

            }else if(mode==="sheet"){

                const result=exportPrintingSheet(
                    canvas,
                    dimensions,
                    config,
                    backImage,
                );

                blob=result.blob;
                extension="pdf";

            }else{

                if(!formats.length){
                    throw new Error("Choose at least one format.");
                }

                blob=await exportBatch(
                    canvas,dimensions,config
                );

                extension="zip";
            }

            downloadBlob(
                blob,
                `${name}${mode==="sheet"?"-Print-Sheet":""}.${extension}`
            );

            setMessage(
                `Export complete · ${(blob.size/1024/1024).toFixed(2)} MB`
            );

        }catch(err){

            setError(
                err.response?.data?.detail||
                err.message||
                "Export failed."
            );

        }finally{
            setBusy(false);
        }
    }

    let layout=null;

    try{

        layout=sheetLayout(
            Number(widthMM),
            Number(heightMM),
            Number(bleed),
            marks
        );

    }catch{}

    const printSettings=mode!=="digital";

    return (
        <div className="pec-backdrop">

            <div className="pec-modal">

                <header className="pec-header">

                    <div>
                        <small>AB TECH MEDIA STUDIO</small>
                        <h2>Professional Export Centre</h2>
                        <p>{title}</p>
                    </div>

                    <button
                        disabled={busy}
                        onClick={onClose}
                        aria-label="Close export centre"
                    >
                        <X size={22}/>
                    </button>

                </header>

                <nav className="pec-tabs">

                    {[
                        ["digital","Digital graphics",Image],
                        ["print","Print PDF",Printer],
                        ["sheet","Printing sheets",FileText],
                        ["batch","Batch export",Package],
                    ].map(([id,label,Icon])=>(
                        <button
                            key={id}
                            disabled={busy}
                            className={mode===id?"active":""}
                            onClick={()=>setMode(id)}
                        >
                            <Icon size={18}/> {label}
                        </button>
                    ))}

                </nav>

                <div className="pec-layout">

                    <section className="pec-preview-panel">

                        <div className="pec-preview">

                            {preview&&(
                                <img
                                    src={preview}
                                    alt="Design export preview"
                                />
                            )}

                        </div>

                        <div className="pec-preview-caption">
                            Original artboard: {dimensions.width}
                            {" × "}
                            {dimensions.height} px
                        </div>

                        {mode==="sheet"&&layout&&(
                            <div className="pec-sheet">

                                <div className="pec-paper">

                                    {layout.positions.map((p,i)=>(
                                        <div
                                            key={i}
                                            className="pec-paper-card"
                                            style={{
                                                left:`${p.x/210*100}%`,
                                                top:`${p.y/297*100}%`,
                                                width:`${(Number(widthMM)+2*Number(bleed))/210*100}%`,
                                                height:`${(Number(heightMM)+2*Number(bleed))/297*100}%`,
                                            }}
                                        >
                                            <img src={preview} alt=""/>
                                        </div>
                                    ))}

                                </div>

                                <p>
                                    A4 printing sheet · {layout.count}
                                    {" copies per page"}
                                </p>

                            </div>
                        )}

                    </section>

                    <section className="pec-settings">

                        {mode==="digital"&&(
                            <>
                                <label>File format</label>

                                <div className="pec-format-grid">

                                    {["png","jpeg","webp","svg"].map(item=>(
                                        <button
                                            key={item}
                                            className={format===item?"active":""}
                                            onClick={()=>setFormat(item)}
                                            disabled={busy}
                                        >
                                            {item.toUpperCase()}
                                        </button>
                                    ))}

                                </div>
                            </>
                        )}

                        {(mode==="digital"||mode==="batch")&&(
                            <>
                                <label>Digital dimensions (pixels)</label>

                                <div className="pec-fields">

                                    <input
                                        type="number"
                                        min="1"
                                        max="8192"
                                        value={width}
                                        onChange={e=>changeWidth(Number(e.target.value))}
                                    />

                                    <input
                                        type="number"
                                        min="1"
                                        max="8192"
                                        value={height}
                                        onChange={e=>changeHeight(Number(e.target.value))}
                                    />

                                </div>

                                <label className="pec-check">
                                    <input
                                        type="checkbox"
                                        checked={locked}
                                        onChange={e=>setLocked(e.target.checked)}
                                    />
                                    Preserve aspect ratio
                                </label>

                                <label className="pec-check">
                                    <input
                                        type="checkbox"
                                        checked={transparent}
                                        onChange={e=>setTransparent(e.target.checked)}
                                    />
                                    Transparent canvas background
                                </label>

                                <label>
                                    Image quality · {Math.round(quality*100)}%
                                </label>

                                <input
                                    type="range"
                                    min=".1"
                                    max="1"
                                    step=".05"
                                    value={quality}
                                    onChange={e=>setQuality(Number(e.target.value))}
                                />
                            </>
                        )}

                        {printSettings&&(
                            <>
                                <label>Print size</label>

                                <select
                                    value={preset}
                                    onChange={e=>selectPreset(e.target.value)}
                                >
                                    {PRINT_PRESETS.map(item=>(
                                        <option key={item.id} value={item.id}>
                                            {item.name} — {item.width} × {item.height} mm
                                        </option>
                                    ))}
                                </select>

                                <div className="pec-fields">

                                    <label>
                                        Width (mm)
                                        <input
                                            type="number"
                                            min="10"
                                            max="1000"
                                            value={widthMM}
                                            onChange={e=>{
                                                setPreset("custom");
                                                setWidthMM(Number(e.target.value));
                                                setBackImage(null);
                                                setBackName("");
                                            }}
                                        />
                                    </label>

                                    <label>
                                        Height (mm)
                                        <input
                                            type="number"
                                            min="10"
                                            max="1000"
                                            value={heightMM}
                                            onChange={e=>{
                                                setPreset("custom");
                                                setHeightMM(Number(e.target.value));
                                                setBackImage(null);
                                                setBackName("");
                                            }}
                                        />
                                    </label>

                                </div>

                                <div className="pec-fields">

                                    <label>
                                        Print resolution
                                        <select
                                            value={dpi}
                                            onChange={e=>setDpi(Number(e.target.value))}
                                        >
                                            <option value="150">150 DPI</option>
                                            <option value="300">300 DPI</option>
                                            <option value="600">600 DPI</option>
                                        </select>
                                    </label>

                                    <label>
                                        Bleed margin
                                        <select
                                            value={bleed}
                                            onChange={e=>{
                                                setBleed(Number(e.target.value));
                                                setBackImage(null);
                                                setBackName("");
                                            }}
                                        >
                                            <option value="0">None</option>
                                            <option value="2">2 mm</option>
                                            <option value="3">3 mm</option>
                                            <option value="5">5 mm</option>
                                        </select>
                                    </label>

                                </div>

                                <label className="pec-check">
                                    <input
                                        type="checkbox"
                                        checked={marks}
                                        onChange={e=>setMarks(e.target.checked)}
                                    />
                                    Include crop marks
                                </label>

                                <div className="pec-summary">

                                    <strong>Print resolution</strong>

                                    <span>
                                        {pixels(Number(widthMM)+2*Number(bleed),dpi)}
                                        {" × "}
                                        {pixels(Number(heightMM)+2*Number(bleed),dpi)}
                                        {" pixels including bleed"}
                                    </span>

                                    <small>RGB color · Raster PDF</small>

                                </div>
                            </>
                        )}

                        <label>Artwork fitting</label>

                        <select
                            value={fit}
                            onChange={e=>setFit(e.target.value)}
                        >
                            <option value="contain">Fit entire artwork</option>
                            <option value="cover">Fill area and crop edges</option>
                        </select>

                        {mode==="sheet"&&(
                            <>
                                <label>Optional back design</label>

                                <input
                                    type="file"
                                    hidden
                                    ref={backInput}
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={e=>{
                                        loadBack(e.target.files?.[0]);
                                        e.target.value="";
                                    }}
                                />

                                <button
                                    onClick={()=>backInput.current.click()}
                                >
                                    <Upload size={16}/>
                                    {backName||"Upload back artwork"}
                                </button>

                                {backImage&&(
                                    <>
                                        <img
                                            className="pec-back-preview"
                                            src={backImage}
                                            alt="Back design"
                                        />

                                        <button onClick={()=>{
                                            setBackImage(null);
                                            setBackName("");
                                        }}>
                                            Remove back design
                                        </button>
                                    </>
                                )}

                                <small>
                                    Double-sided sheets use long-edge
                                    alignment. Test your printer before
                                    printing a full batch.
                                </small>
                            </>
                        )}

                        {mode==="batch"&&(
                            <>
                                <label>Include file formats</label>

                                <div className="pec-format-grid">

                                    {["png","jpeg","webp","svg","pdf"].map(item=>(
                                        <button
                                            key={item}
                                            className={formats.includes(item)?"active":""}
                                            onClick={()=>setFormats(old=>
                                                old.includes(item)
                                                    ?old.filter(v=>v!==item)
                                                    :[...old,item]
                                            )}
                                        >
                                            {formats.includes(item)&&<Check size={14}/>}
                                            {item.toUpperCase()}
                                        </button>
                                    ))}

                                </div>
                            </>
                        )}

                        {error&&(
                            <div className="pec-error">{String(error)}</div>
                        )}

                        {message&&(
                            <div className="pec-success">{message}</div>
                        )}

                        <button
                            className="pec-gold"
                            disabled={busy}
                            onClick={()=>runExport()}
                        >
                            {busy
                                ?<LoaderCircle className="pec-spin" size={19}/>
                                :<Download size={19}/>}
                            {busy?"Preparing export...":"Download export"}
                        </button>

                        <button
                            disabled={busy}
                            onClick={()=>runExport(true)}
                        >
                            Save PNG to Media Library
                        </button>

                    </section>

                </div>

            </div>

        </div>
    );
}
