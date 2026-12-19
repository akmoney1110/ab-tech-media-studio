import {
    useEffect,
    useRef,
    useState,
} from "react";

import {
    Canvas,
    Rect,
    Circle,
    Triangle,
    Line,
    IText,
    FabricImage,
    Shadow,
} from "fabric";

import {
    MousePointer2,
    Type,
    ImagePlus,
    Square,
    Circle as CircleIcon,
    Triangle as TriangleIcon,
    Minus,
    Layers,
    Undo2,
    Redo2,
    Download,
    Copy,
    Trash2,
    Lock,
    Unlock,
    Eye,
    EyeOff,
    ArrowUp,
    ArrowDown,
    AlignLeft,
    AlignCenter,
    AlignRight,
    Bold,
    Italic,
    Underline,
    ZoomIn,
    ZoomOut,
    Maximize,
    Upload,
    Save,
    FolderOpen,
    Plus,
    X,
} from "lucide-react";

import {
    imageAPI,
    mediaAPI,
} from "../../services/api";

import "./DesignStudio.css";

import {
    lazy as lazyExport,
    Suspense as ExportSuspense,
} from "react";

import {Printer as ExportPrinter} from "lucide-react";

const ExportCentre=lazyExport(
    ()=>import("./export/ExportCentre")
);

// PROFESSIONAL_EXPORT_CENTRE_V1

import TemplateGallery from "./templates/TemplateGallery";
import {createTemplate} from "./templates/templateEngine";
import {LayoutTemplate} from "lucide-react";

// TEMPLATE_BRAND_STUDIO_V1

const GOLD = "#D5B36A";
const NAVY = "#101D35";

const presets = [
    ["Full HD",1920,1080],
    ["YouTube thumbnail",1280,720],
    ["Instagram square",1080,1080],
    ["Instagram portrait",1080,1350],
    ["Story / Reel",1080,1920],
    ["Website banner",1920,600],
    ["Business card",1050,600],
    ["A4 portrait",2480,3508],
];

const fonts = [
    "Arial",
    "Helvetica",
    "Georgia",
    "Verdana",
    "Times New Roman",
    "Courier New",
    "Trebuchet MS",
];

function uid(){
    return crypto.randomUUID();
}

function objectName(object){
    if(object.name)return object.name;
    if(object.type==="i-text")return object.text;
    return object.type || "Object";
}

export default function DesignStudio({
    assets=[],
    refresh,
    active=true,
}){

    const element=useRef(null);
    const stage=useRef(null);
    const canvas=useRef(null);
    const uploadInput=useRef(null);
    const projectInput=useRef(null);

    const history=useRef([]);
    const future=useRef([]);
    const restoring=useRef(false);
    const dimensions=useRef({width:1920,height:1080});
    const zoomRef=useRef(1);

    const [size,setSize]=useState(dimensions.current);
    const [zoom,setZoom]=useState(100);
    const [selected,setSelected]=useState(null);
    const [layers,setLayers]=useState([]);
    const [title,setTitle]=useState("Untitled design");
    const [background,setBackground]=useState(NAVY);
    const [library,setLibrary]=useState(false);
    const [templateGallery,setTemplateGallery]=useState(false);
    const [exportCentre,setExportCentre]=useState(false);
    const [busy,setBusy]=useState(false);
    const [message,setMessage]=useState("");
    const [error,setError]=useState("");
    const [format,setFormat]=useState("png");
    const [quality,setQuality]=useState(.95);
    const [historyCount,setHistoryCount]=useState(0);
    const [futureCount,setFutureCount]=useState(0);

    function snapshot(){
        const c=canvas.current;
        return JSON.stringify({
            ...dimensions.current,
            scene:c.toObject([
                "id","name","studioLocked",
            ]),
        });
    }

    function synchronize(){
        const c=canvas.current;
        if(!c)return;

        const object=c.getActiveObject();

        setSelected(object ? {
            id:object.id,
            type:object.type,
            text:object.text,
            fill:typeof object.fill==="string"
                ? object.fill : GOLD,
            stroke:typeof object.stroke==="string"
                ? object.stroke : GOLD,
            strokeWidth:object.strokeWidth||0,
            opacity:object.opacity??1,
            angle:object.angle||0,
            fontFamily:object.fontFamily||"Arial",
            fontSize:object.fontSize||48,
            fontWeight:object.fontWeight||"normal",
            fontStyle:object.fontStyle||"normal",
            underline:!!object.underline,
            textAlign:object.textAlign||"left",
            shadow:!!object.shadow,
        }:null);

        setLayers(
            [...c.getObjects()].reverse().map(o=>({
                id:o.id,
                name:objectName(o),
                visible:o.visible!==false,
                locked:!!o.studioLocked,
                type:o.type,
            }))
        );

        setBackground(
            typeof c.backgroundColor==="string"
                ? c.backgroundColor : ""
        );
    }

    function record(){
        if(restoring.current||!canvas.current)return;

        const value=snapshot();

        if(history.current.at(-1)!==value){
            history.current.push(value);
            history.current=history.current.slice(-25);
            future.current=[];
        }

        setHistoryCount(history.current.length);
        setFutureCount(future.current.length);
        synchronize();
    }

    function fit(){
        const c=canvas.current;
        if(!c||!stage.current)return;

        const {width,height}=dimensions.current;

        const scale=Math.max(.01,Math.min(
            (stage.current.clientWidth-48)/width,
            (stage.current.clientHeight-48)/height,
            1
        ))*zoomRef.current;

        c.setDimensions({
            width:Math.round(width*scale),
            height:Math.round(height*scale),
        });

        c.setViewportTransform([
            scale,0,0,scale,0,0,
        ]);

        c.calcOffset();
        c.requestRenderAll();
    }

    useEffect(()=>{

        const c=new Canvas(element.current,{
            backgroundColor:NAVY,
            preserveObjectStacking:true,
            selection:true,
        });

        canvas.current=c;

        const events=[
            "object:added",
            "object:removed",
            "object:modified",
            "text:changed",
        ];

        events.forEach(event=>c.on(event,record));

        [
            "selection:created",
            "selection:updated",
            "selection:cleared",
        ].forEach(event=>c.on(event,synchronize));

        const observer=new ResizeObserver(fit);
        observer.observe(stage.current);

        fit();
        record();

        return ()=>{
            observer.disconnect();
            canvas.current=null;
            c.dispose();
        };

    },[]);

    function applyTemplate(template,brand){

        const c=canvas.current;

        if(!c||busy)return;

        if(c.getObjects().length&&!window.confirm(
            "Replace the current artboard with this template? You can undo this action."
        ))return;

        let design;

        try{
            design=createTemplate(template,brand);
        }catch(err){
            setError(err.message||"Unable to create template.");
            return;
        }

        restoring.current=true;

        try{

            c.discardActiveObject();

            c.remove(...c.getObjects());

            dimensions.current={
                width:design.width,
                height:design.height,
            };

            setSize({...dimensions.current});

            c.backgroundColor=design.background;

            design.objects.forEach(object=>c.add(object));

            setTitle(`${brand.name} - ${template.name}`);

            fit();
            c.requestRenderAll();

            setTemplateGallery(false);
            setError("");
            setMessage("Editable template loaded.");

        }finally{
            restoring.current=false;
            record();
        }
    }

    function updateZoom(value){
        value=Math.max(25,Math.min(200,value));
        setZoom(value);
        zoomRef.current=value/100;
        fit();
    }

    function resize(width,height){

        width=Number(width);
        height=Number(height);

        if(
            !Number.isInteger(width)||
            !Number.isInteger(height)||
            width<1||height<1||
            width>4096||height>4096||
            width*height>16000000
        ){
            setError("Unsupported canvas dimensions.");
            return;
        }

        dimensions.current={width,height};
        setSize({width,height});
        setError("");
        fit();
        record();
    }

    function add(object,name){

        const c=canvas.current;

        object.set({
            id:uid(),
            name,
            left:dimensions.current.width/2,
            top:dimensions.current.height/2,
            originX:"center",
            originY:"center",
            cornerColor:GOLD,
            borderColor:GOLD,
            transparentCorners:false,
        });

        c.add(object);
        c.setActiveObject(object);
        c.requestRenderAll();
        synchronize();
    }

    function addText(){
        add(new IText("Your headline",{
            fontFamily:"Arial",
            fontSize:72,
            fontWeight:"bold",
            fill:"#FFFFFF",
        }),"Text");
    }

    function addShape(type){

        const style={
            fill:GOLD,
            strokeWidth:0,
        };

        if(type==="rectangle"){
            add(new Rect({
                ...style,
                width:350,
                height:200,
                rx:12,
                ry:12,
            }),"Rectangle");
        }

        if(type==="circle"){
            add(new Circle({
                ...style,
                radius:120,
            }),"Circle");
        }

        if(type==="triangle"){
            add(new Triangle({
                ...style,
                width:240,
                height:220,
            }),"Triangle");
        }

        if(type==="line"){
            add(new Line([0,0,350,0],{
                stroke:GOLD,
                strokeWidth:8,
            }),"Line");
        }
    }

    function modify(values){

        const c=canvas.current;
        const object=c.getActiveObject();

        if(!object)return;

        object.set(values);
        object.setCoords();

        c.requestRenderAll();
        record();
    }

    function selectLayer(id){

        const c=canvas.current;
        const object=c.getObjects().find(o=>o.id===id);

        if(object&&object.visible&&!object.studioLocked){
            c.setActiveObject(object);
            c.requestRenderAll();
            synchronize();
        }
    }

    function layerAction(id,action){

        const c=canvas.current;
        const object=c.getObjects().find(o=>o.id===id);

        if(!object)return;

        if(action==="visibility"){
            object.set("visible",!object.visible);
            c.discardActiveObject();
        }

        if(action==="lock"){
            const locked=!object.studioLocked;

            object.set({
                studioLocked:locked,
                selectable:!locked,
                evented:!locked,
                lockMovementX:locked,
                lockMovementY:locked,
                lockRotation:locked,
                lockScalingX:locked,
                lockScalingY:locked,
            });

            c.discardActiveObject();
        }

        if(action==="up")c.bringObjectForward(object);
        if(action==="down")c.sendObjectBackwards(object);
        if(action==="delete")c.remove(object);

        c.requestRenderAll();
        record();
    }

    async function duplicate(){

        const c=canvas.current;
        const object=c.getActiveObject();

        if(!object||object.type==="activeSelection")return;

        const copy=await object.clone([
            "name","studioLocked",
        ]);

        copy.set({
            id:uid(),
            name:objectName(object)+" copy",
            left:object.left+30,
            top:object.top+30,
        });

        c.add(copy);
        c.setActiveObject(copy);
        c.requestRenderAll();
        synchronize();
    }

    function remove(){

        const c=canvas.current;
        const objects=c.getActiveObjects();

        c.discardActiveObject();

        objects.forEach(object=>c.remove(object));

        c.requestRenderAll();
        record();
    }

    async function restore(value){

        restoring.current=true;

        try{
            const data=JSON.parse(value);
            const c=canvas.current;

            c.discardActiveObject();

            await c.loadFromJSON(data.scene);

            dimensions.current={
                width:data.width,
                height:data.height,
            };

            setSize({...dimensions.current});

            c.getObjects().forEach(object=>{
                if(!object.id)object.id=uid();
            });

            fit();
            synchronize();

        }finally{
            restoring.current=false;
        }
    }

    async function undo(){

        if(history.current.length<2||busy)return;

        setBusy(true);

        try{
            future.current.push(history.current.pop());
            await restore(history.current.at(-1));
        }catch{
            setError("Unable to restore design history.");
        }finally{
            setHistoryCount(history.current.length);
            setFutureCount(future.current.length);
            setBusy(false);
        }
    }

    async function redo(){

        if(!future.current.length||busy)return;

        setBusy(true);

        try{
            const value=future.current.pop();
            history.current.push(value);
            await restore(value);
        }catch{
            setError("Unable to restore design history.");
        }finally{
            setHistoryCount(history.current.length);
            setFutureCount(future.current.length);
            setBusy(false);
        }
    }

    function changeBackground(color){
        canvas.current.backgroundColor=color;
        canvas.current.requestRenderAll();
        record();
    }

    async function insertBlob(blob){

        if(blob.size>20*1024*1024){
            throw new Error("Image exceeds 20 MB.");
        }

        const bitmap=await createImageBitmap(blob);

        try{
            if(bitmap.width*bitmap.height>16000000){
                throw new Error("Image exceeds pixel limit.");
            }

            // Embed the image so saved projects remain portable.
            const reader=new FileReader();

            const dataURL=await new Promise((resolve,reject)=>{
                reader.onload=()=>resolve(reader.result);
                reader.onerror=reject;
                reader.readAsDataURL(blob);
            });

            const image=await FabricImage.fromURL(dataURL);

            const scale=Math.min(
                dimensions.current.width*.7/image.width,
                dimensions.current.height*.7/image.height,
                1
            );

            image.scale(scale);
            add(image,"Image");

        }finally{
            bitmap.close();
        }
    }

    async function importFile(file){

        if(!file||busy)return;

        if(!["image/png","image/jpeg","image/webp"].includes(file.type)){
            setError("Select a PNG, JPEG or WebP image.");
            return;
        }

        setBusy(true);
        setError("");

        try{
            await insertBlob(file);
        }catch(err){
            setError(err.message||"Unable to import image.");
        }finally{
            setBusy(false);
        }
    }

    async function importAsset(asset){

        setBusy(true);
        setError("");

        try{
            const response=await mediaAPI.file(
                `/api/media/assets/${asset.id}/file/`
            );

            await insertBlob(new Blob(
                [response.data],
                {type:asset.mime_type||"image/png"}
            ));

            setLibrary(false);

        }catch(err){
            setError(err.message||"Unable to load image.");
        }finally{
            setBusy(false);
        }
    }

    function downloadBlob(blob,filename){

        const url=URL.createObjectURL(blob);
        const anchor=document.createElement("a");

        anchor.href=url;
        anchor.download=filename;

        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();

        setTimeout(()=>URL.revokeObjectURL(url),60000);
    }

    function safeTitle(){
        return title.trim().replace(/[\\/:*?"<>|]/g,"-")
            ||"Untitled design";
    }

    async function renderBlob(){

        const c=canvas.current;
        const viewport=c.viewportTransform.slice();
        const oldWidth=c.getWidth();
        const oldHeight=c.getHeight();

        try{
            c.discardActiveObject();

            c.setViewportTransform([1,0,0,1,0,0]);

            c.setDimensions(dimensions.current);

            const output=c.toCanvasElement(1);

            if(format==="jpeg"){
                const context=output.getContext("2d");

                context.globalCompositeOperation="destination-over";
                context.fillStyle="#FFFFFF";
                context.fillRect(0,0,output.width,output.height);
                context.globalCompositeOperation="source-over";
            }

            return await new Promise((resolve,reject)=>{
                output.toBlob(
                    blob=>blob
                        ? resolve(blob)
                        : reject(new Error("Image export failed.")),
                    `image/${format}`,
                    quality
                );
            });

        }finally{
            c.setDimensions({
                width:oldWidth,
                height:oldHeight,
            });

            c.setViewportTransform(viewport);
            c.requestRenderAll();
            synchronize();
        }
    }

    async function exportDesign(saveToLibrary=false){

        if(busy)return;

        setBusy(true);
        setError("");
        setMessage("");

        try{
            const blob=await renderBlob();

            const extension=blob.type==="image/jpeg"
                ?"jpg"
                :blob.type==="image/webp"?"webp":"png";

            const filename=`${safeTitle()}.${extension}`;

            if(saveToLibrary){

                const file=new File(
                    [blob],
                    filename,
                    {type:blob.type}
                );

                await imageAPI.upload(file);
                setMessage("Design saved to Media Library.");
                await refresh?.();

            }else{
                downloadBlob(blob,filename);
                setMessage("Design exported.");
            }

        }catch(err){
            setError(
                err.response?.data?.detail||
                err.message||
                "Unable to export design."
            );
        }finally{
            setBusy(false);
        }
    }

    function saveProject(){

        const data={
            version:1,
            title,
            ...JSON.parse(snapshot()),
        };

        downloadBlob(
            new Blob(
                [JSON.stringify(data)],
                {type:"application/json"}
            ),
            `${safeTitle()}.abdesign`
        );

        setMessage("Editable design project saved.");
    }

    async function openProject(file){

        if(!file||busy)return;

        if(file.size>40*1024*1024){
            setError("Project exceeds 40 MB.");
            return;
        }

        setBusy(true);

        try{
            const data=JSON.parse(await file.text());

            if(
                data.version!==1||
                !Number.isInteger(data.width)||
                !Number.isInteger(data.height)||
                data.width<1||data.height<1||
                data.width>4096||data.height>4096||
                data.width*data.height>16000000||
                !Array.isArray(data.scene?.objects)||
                data.scene.objects.length>100
            ){
                throw new Error("Invalid design project.");
            }

            const allowed=new Set([
                "rect","circle","triangle","line",
                "i-text","itext","image",
            ]);

            for(const object of data.scene.objects){

                if(!allowed.has(String(object.type).toLowerCase())){
                    throw new Error("Unsupported design object.");
                }

                if(
                    String(object.type).toLowerCase()==="image"&&
                    !/^data:image\/(png|jpeg|webp);base64,/.test(
                        object.src||""
                    )
                ){
                    throw new Error("External project images are not supported.");
                }

                if(
                    object.clipPath||
                    object.fill?.type||
                    object.stroke?.type||
                    object.filters?.length
                ){
                    throw new Error("Unsupported project styling.");
                }
            }

            if(typeof data.scene.background!=="string"&&
                data.scene.background!==undefined){
                throw new Error("Unsupported project background.");
            }

            if(data.scene.backgroundImage||
                data.scene.overlayImage||
                data.scene.clipPath){
                throw new Error("Unsupported project content.");
            }

            await restore(JSON.stringify(data));

            setTitle(String(data.title||"Untitled design").slice(0,200));

            history.current=[];
            future.current=[];
            record();

            setMessage("Editable design opened.");

        }catch(err){
            setError(err.message||"Unable to open project.");
        }finally{
            setBusy(false);
        }
    }

    useEffect(()=>{

        function keyboard(event){

            if(
                !active||
                event.defaultPrevented||
                event.target?.isContentEditable||
                templateGallery||
                exportCentre||
                library
            )return;

            if(
                busy||
                ["INPUT","TEXTAREA","SELECT"].includes(event.target.tagName)||
                canvas.current?.getActiveObject()?.isEditing
            )return;

            if(event.key==="Delete"||event.key==="Backspace"){
                event.preventDefault();
                remove();
            }

            if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="z"){
                event.preventDefault();
                if(event.shiftKey)redo();
                else undo();
            }
        }

        window.addEventListener("keydown",keyboard);

        return ()=>window.removeEventListener("keydown",keyboard);

    },[busy,active,templateGallery,exportCentre,library]);

    const textSelected=["i-text","itext"].includes(
        String(selected?.type||"").toLowerCase()
    );

    return (
        <div className="ds-root">

            <input
                hidden
                ref={uploadInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={e=>{
                    importFile(e.target.files?.[0]);
                    e.target.value="";
                }}
            />

            <input
                hidden
                ref={projectInput}
                type="file"
                accept=".abdesign"
                onChange={e=>{
                    openProject(e.target.files?.[0]);
                    e.target.value="";
                }}
            />

            <header className="ds-header">
                <div>
                    <small>AB CREATIVE SUITE</small>
                    <h2>Professional Design Studio</h2>
                </div>

                <input
                    value={title}
                    maxLength={200}
                    onChange={e=>setTitle(e.target.value)}
                />

                <div className="ds-actions">

                    <button
                        disabled={busy}
                        onClick={()=>setExportCentre(true)}
                    >
                        <ExportPrinter size={17}/>
                        Export Centre
                    </button>

                    <button
                        disabled={busy}
                        onClick={()=>setTemplateGallery(true)}
                    >
                        <LayoutTemplate size={17}/> Templates & Brands
                    </button>

                    <button disabled={busy||historyCount<2} onClick={undo}>
                        <Undo2 size={17}/>
                    </button>
                    <button disabled={busy||!futureCount} onClick={redo}>
                        <Redo2 size={17}/>
                    </button>
                    <button disabled={busy} onClick={()=>projectInput.current.click()}>
                        <FolderOpen size={17}/> Open
                    </button>
                    <button disabled={busy} onClick={saveProject}>
                        <Save size={17}/> Project
                    </button>
                    <button className="ds-gold" disabled={busy} onClick={()=>exportDesign()}>
                        <Download size={17}/> Export
                    </button>
                </div>
            </header>

            {error&&<div className="ds-error">{String(error)}</div>}
            {message&&<div className="ds-message">{message}</div>}

            <div className="ds-workspace">

                <nav className="ds-toolbar">

                    {[
                        [MousePointer2,"Select",()=>canvas.current.discardActiveObject().requestRenderAll()],
                        [Type,"Text",addText],
                        [Upload,"Upload",()=>uploadInput.current.click()],
                        [ImagePlus,"Library",()=>setLibrary(true)],
                        [Square,"Rectangle",()=>addShape("rectangle")],
                        [CircleIcon,"Circle",()=>addShape("circle")],
                        [TriangleIcon,"Triangle",()=>addShape("triangle")],
                        [Minus,"Line",()=>addShape("line")],
                        [Copy,"Duplicate",duplicate],
                        [Trash2,"Delete",remove],
                    ].map(([Icon,label,action])=>(
                        <button
                            key={label}
                            title={label}
                            disabled={busy}
                            onClick={action}
                        >
                            <Icon size={21}/>
                            <span>{label}</span>
                        </button>
                    ))}

                </nav>

                <main className="ds-main">

                    <div className="ds-artboard-header">
                        <span>ARTBOARD 01</span>
                        <span>{size.width} × {size.height} px</span>
                    </div>

                    <div
                        className="ds-stage"
                        ref={stage}
                        onDragOver={e=>e.preventDefault()}
                        onDrop={e=>{
                            e.preventDefault();
                            importFile(e.dataTransfer.files?.[0]);
                        }}
                    >
                        <canvas ref={element}/>
                    </div>

                    <footer className="ds-footer">

                        <button onClick={()=>updateZoom(zoom-25)}>
                            <ZoomOut size={18}/>
                        </button>

                        <input
                            type="range"
                            min="25"
                            max="200"
                            value={zoom}
                            onChange={e=>updateZoom(Number(e.target.value))}
                        />

                        <button onClick={()=>updateZoom(zoom+25)}>
                            <ZoomIn size={18}/>
                        </button>

                        <span>{zoom}%</span>

                        <button onClick={()=>updateZoom(100)}>Fit</button>

                        <button onClick={()=>{
                            if(document.fullscreenElement){
                                document.exitFullscreen?.();
                            }else{
                                stage.current.requestFullscreen?.();
                            }
                        }}>
                            <Maximize size={18}/>
                        </button>

                    </footer>

                </main>

                <aside className="ds-inspector">

                    <section>
                        <h3>Artboard</h3>

                        <select
                            value={`${size.width}x${size.height}`}
                            onChange={e=>{
                                const [w,h]=e.target.value.split("x").map(Number);
                                resize(w,h);
                            }}
                        >
                            <option value={`${size.width}x${size.height}`}>
                                Current · {size.width} × {size.height}
                            </option>

                            {presets.map(([name,w,h])=>(
                                <option key={name} value={`${w}x${h}`}>
                                    {name} · {w} × {h}
                                </option>
                            ))}
                        </select>

                        <div className="ds-two">
                            <label>
                                Width
                                <input
                                    key={`w${size.width}`}
                                    type="number"
                                    defaultValue={size.width}
                                    onBlur={e=>resize(e.target.value,size.height)}
                                />
                            </label>
                            <label>
                                Height
                                <input
                                    key={`h${size.height}`}
                                    type="number"
                                    defaultValue={size.height}
                                    onBlur={e=>resize(size.width,e.target.value)}
                                />
                            </label>
                        </div>

                        <label>Background</label>

                        <input
                            type="color"
                            value={/^#[0-9a-f]{6}$/i.test(background)?background:"#ffffff"}
                            onChange={e=>changeBackground(e.target.value)}
                        />

                        <button onClick={()=>changeBackground("")}>
                            Transparent background
                        </button>

                        <div className="ds-swatches">
                            {[NAVY,GOLD,"#FFFFFF","#000000","#F2F4F7","#2563EB"].map(color=>(
                                <button
                                    key={color}
                                    title={color}
                                    style={{background:color}}
                                    onClick={()=>changeBackground(color)}
                                />
                            ))}
                        </div>
                    </section>

                    {selected&&(
                        <section>
                            <h3>Object properties</h3>

                            {textSelected&&(
                                <>
                                    <label>Font family</label>
                                    <select
                                        value={selected.fontFamily}
                                        onChange={e=>modify({fontFamily:e.target.value})}
                                    >
                                        {fonts.map(font=>(
                                            <option key={font}>{font}</option>
                                        ))}
                                    </select>

                                    <label>Font size</label>
                                    <input
                                        type="number"
                                        min="8"
                                        max="500"
                                        value={selected.fontSize}
                                        onChange={e=>modify({
                                            fontSize:Math.max(8,Math.min(500,Number(e.target.value)))
                                        })}
                                    />

                                    <div className="ds-actions">
                                        <button
                                            className={selected.fontWeight==="bold"?"active":""}
                                            onClick={()=>modify({
                                                fontWeight:selected.fontWeight==="bold"?"normal":"bold"
                                            })}
                                        ><Bold size={17}/></button>

                                        <button
                                            className={selected.fontStyle==="italic"?"active":""}
                                            onClick={()=>modify({
                                                fontStyle:selected.fontStyle==="italic"?"normal":"italic"
                                            })}
                                        ><Italic size={17}/></button>

                                        <button
                                            className={selected.underline?"active":""}
                                            onClick={()=>modify({underline:!selected.underline})}
                                        ><Underline size={17}/></button>
                                    </div>

                                    <div className="ds-actions">
                                        {[
                                            ["left",AlignLeft],
                                            ["center",AlignCenter],
                                            ["right",AlignRight],
                                        ].map(([alignment,Icon])=>(
                                            <button
                                                key={alignment}
                                                className={selected.textAlign===alignment?"active":""}
                                                onClick={()=>modify({textAlign:alignment})}
                                            ><Icon size={17}/></button>
                                        ))}
                                    </div>
                                </>
                            )}

                            <label>Fill color</label>
                            <input
                                type="color"
                                value={/^#[0-9a-f]{6}$/i.test(selected.fill)?selected.fill:GOLD}
                                onChange={e=>modify({fill:e.target.value})}
                            />

                            <label>Border color</label>
                            <input
                                type="color"
                                value={/^#[0-9a-f]{6}$/i.test(selected.stroke)?selected.stroke:GOLD}
                                onChange={e=>modify({stroke:e.target.value})}
                            />

                            <label>Border · {selected.strokeWidth}px</label>
                            <input
                                type="range"
                                min="0"
                                max="30"
                                value={selected.strokeWidth}
                                onChange={e=>modify({strokeWidth:Number(e.target.value)})}
                            />

                            <label>Opacity · {Math.round(selected.opacity*100)}%</label>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step=".01"
                                value={selected.opacity}
                                onChange={e=>modify({opacity:Number(e.target.value)})}
                            />

                            <label>Rotation · {Math.round(selected.angle)}°</label>
                            <input
                                type="range"
                                min="0"
                                max="360"
                                value={(selected.angle+360)%360}
                                onChange={e=>modify({angle:Number(e.target.value)})}
                            />

                            <button onClick={()=>modify({
                                shadow:selected.shadow?null:new Shadow({
                                    color:"rgba(0,0,0,0.45)",
                                    blur:20,
                                    offsetX:8,
                                    offsetY:12,
                                })
                            })}>
                                {selected.shadow?"Remove shadow":"Add shadow"}
                            </button>

                            <button onClick={()=>modify({
                                left:size.width/2,
                                top:size.height/2,
                                originX:"center",
                                originY:"center",
                            })}>
                                Center on artboard
                            </button>

                        </section>
                    )}

                    <section>
                        <h3><Layers size={17}/> Layers ({layers.length})</h3>

                        {layers.map(layer=>(
                            <div
                                key={layer.id}
                                className={`ds-layer ${selected?.id===layer.id?"active":""}`}
                            >
                                <button
                                    className="ds-layer-name"
                                    onClick={()=>selectLayer(layer.id)}
                                >
                                    {layer.name}
                                </button>

                                <div className="ds-layer-actions">
                                    {[
                                        ["visibility",layer.visible?Eye:EyeOff],
                                        ["lock",layer.locked?Lock:Unlock],
                                        ["up",ArrowUp],
                                        ["down",ArrowDown],
                                        ["delete",Trash2],
                                    ].map(([action,Icon])=>(
                                        <button
                                            key={action}
                                            title={action}
                                            disabled={busy}
                                            onClick={()=>layerAction(layer.id,action)}
                                        ><Icon size={13}/></button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </section>

                    <section>
                        <h3>Export settings</h3>

                        <select value={format} onChange={e=>setFormat(e.target.value)}>
                            <option value="png">PNG · Transparency</option>
                            <option value="jpeg">JPEG · Photography</option>
                            <option value="webp">WebP · Optimized</option>
                        </select>

                        {format!=="png"&&(
                            <>
                                <label>Quality · {Math.round(quality*100)}%</label>
                                <input
                                    type="range"
                                    min=".1"
                                    max="1"
                                    step=".01"
                                    value={quality}
                                    onChange={e=>setQuality(Number(e.target.value))}
                                />
                            </>
                        )}

                        <button
                            className="ds-gold"
                            disabled={busy}
                            onClick={()=>exportDesign(true)}
                        >
                            <Save size={17}/> Save to Media Library
                        </button>
                    </section>

                </aside>

            </div>

            {exportCentre&&canvas.current&&(
                <ExportSuspense fallback={
                    <div className="panel">
                        Loading Export Centre...
                    </div>
                }>
                    <ExportCentre
                        canvas={canvas.current}
                        dimensions={{...dimensions.current}}
                        title={title}
                        refresh={refresh}
                        onClose={()=>setExportCentre(false)}
                    />
                </ExportSuspense>
            )}

            {templateGallery&&(
                <TemplateGallery
                    onApply={applyTemplate}
                    onClose={()=>setTemplateGallery(false)}
                />
            )}

            {library&&(
                <div className="ds-modal-backdrop">
                    <div className="ds-modal">
                        <header>
                            <h2>Image Library</h2>
                            <button onClick={()=>setLibrary(false)}>
                                <X size={20}/>
                            </button>
                        </header>

                        <div className="ds-library">
                            {assets.filter(a=>a.asset_type==="image").map(asset=>(
                                <button
                                    key={asset.id}
                                    disabled={busy}
                                    onClick={()=>importAsset(asset)}
                                >
                                    <ImagePlus size={25}/>
                                    <strong>{asset.title}</strong>
                                    <small>{asset.width} × {asset.height}</small>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}

// DESIGN_FINAL_INTEGRATION_V1
