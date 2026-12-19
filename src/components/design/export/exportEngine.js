import {jsPDF} from "jspdf";
import JSZip from "jszip";

export const PRINT_PRESETS = [
    {id:"business",name:"Business card",width:85,height:55},
    {id:"business-us",name:"US business card",width:88.9,height:50.8},
    {id:"business-large",name:"Large business card",width:90,height:55},
    {id:"complimentary",name:"Complimentary card",width:210,height:99},
    {id:"a6",name:"A6 portrait",width:105,height:148},
    {id:"a5",name:"A5 portrait",width:148,height:210},
    {id:"a4",name:"A4 portrait",width:210,height:297},
    {id:"a4-landscape",name:"A4 landscape",width:297,height:210},
    {id:"a3",name:"A3 portrait",width:297,height:420},
    {id:"custom",name:"Custom dimensions",width:100,height:100},
];

const MAX_PIXELS=32000000;
const MAX_DIMENSION=8192;

export function pixels(mm,dpi){
    return Math.round(Number(mm)/25.4*Number(dpi));
}

export function safeName(name){
    return String(name||"AB-Design")
        .replace(/[^a-zA-Z0-9 _-]/g,"")
        .trim()
        .replace(/\s+/g,"-")
        .slice(0,100)||"AB-Design";
}

export function downloadBlob(blob,filename){

    const url=URL.createObjectURL(blob);

    const anchor=document.createElement("a");

    anchor.href=url;
    anchor.download=filename;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export function validateDimensions(width,height){

    if(
        !Number.isInteger(width)||
        !Number.isInteger(height)||
        width<1||
        height<1||
        width>MAX_DIMENSION||
        height>MAX_DIMENSION||
        width*height>MAX_PIXELS
    ){
        throw new Error(
            "Export exceeds the 8192px dimension or 32MP memory limit."
        );
    }
}

export function canvasBlob(canvas,type,quality=.95){

    return new Promise((resolve,reject)=>{

        canvas.toBlob(blob=>{

            if(blob&&blob.type===type){
                resolve(blob);
            }else{
                reject(new Error("Unsupported image export format."));
            }

        },type,quality);
    });
}

export function rasterize(
    fabricCanvas,
    dimensions,
    width,
    height,
    {
        transparent=false,
        background="#FFFFFF",
        fit="contain",
    }={}
){

    validateDimensions(width,height);

    const c=fabricCanvas;

    const oldWidth=c.getWidth();
    const oldHeight=c.getHeight();
    const oldViewport=[...c.viewportTransform];
    const oldBackground=c.backgroundColor;
    const oldActive=c.getActiveObject();

    let source;

    try{

        c.discardActiveObject();

        c.setViewportTransform([1,0,0,1,0,0]);

        c.setDimensions({
            width:dimensions.width,
            height:dimensions.height,
        });

        if(transparent)c.backgroundColor="";

        const ratio=Math.max(
            width/dimensions.width,
            height/dimensions.height,
        );

        const maxRatio=Math.min(
            MAX_DIMENSION/dimensions.width,
            MAX_DIMENSION/dimensions.height,
            Math.sqrt(
                MAX_PIXELS/
                (dimensions.width*dimensions.height)
            ),
        );

        const multiplier=Math.min(
            Math.max(1,ratio),
            maxRatio,
        );

        source=c.toCanvasElement(multiplier);

    }finally{

        c.backgroundColor=oldBackground;

        c.setDimensions({
            width:oldWidth,
            height:oldHeight,
        });

        c.setViewportTransform(oldViewport);

        if(oldActive)c.setActiveObject(oldActive);

        c.requestRenderAll();
    }

    const output=document.createElement("canvas");

    output.width=width;
    output.height=height;

    const ctx=output.getContext("2d");

    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";

    if(!transparent){

        ctx.fillStyle=background;
        ctx.fillRect(0,0,width,height);
    }

    const ratio=fit==="cover"
        ?Math.max(width/source.width,height/source.height)
        :Math.min(width/source.width,height/source.height);

    const drawWidth=source.width*ratio;
    const drawHeight=source.height*ratio;

    ctx.drawImage(
        source,
        (width-drawWidth)/2,
        (height-drawHeight)/2,
        drawWidth,
        drawHeight,
    );

    return output;
}

export async function exportRaster(
    fabricCanvas,
    dimensions,
    options
){

    const format=options.format||"png";

    const mime={
        png:"image/png",
        jpeg:"image/jpeg",
        webp:"image/webp",
    }[format];

    if(!mime)throw new Error("Invalid raster format.");

    const output=rasterize(
        fabricCanvas,
        dimensions,
        options.width,
        options.height,
        {
            transparent:format!=="jpeg"&&options.transparent,
            background:options.background||"#FFFFFF",
            fit:options.fit||"contain",
        }
    );

    return canvasBlob(
        output,
        mime,
        options.quality??.95,
    );
}

export function exportSVG(c,dimensions,transparent=false){

    const oldViewport=[...c.viewportTransform];
    const oldWidth=c.getWidth();
    const oldHeight=c.getHeight();
    const oldBackground=c.backgroundColor;

    try{

        c.setViewportTransform([1,0,0,1,0,0]);

        c.setDimensions({
            width:dimensions.width,
            height:dimensions.height,
        });

        if(transparent)c.backgroundColor="";

        const svg=c.toSVG({
            width:String(dimensions.width),
            height:String(dimensions.height),
            viewBox:{
                x:0,
                y:0,
                width:dimensions.width,
                height:dimensions.height,
            },
        });

        return new Blob(
            [svg],
            {type:"image/svg+xml;charset=utf-8"}
        );

    }finally{

        c.backgroundColor=oldBackground;

        c.setDimensions({
            width:oldWidth,
            height:oldHeight,
        });

        c.setViewportTransform(oldViewport);
        c.requestRenderAll();
    }
}

function cropMarks(pdf,x,y,width,height,bleed=0){

    const gap=bleed+1;
    const length=3;

    pdf.setDrawColor(0);
    pdf.setLineWidth(.15);

    pdf.line(x-gap-length,y,x-gap,y);
    pdf.line(x,y-gap-length,x,y-gap);

    pdf.line(x+width+gap,y,x+width+gap+length,y);
    pdf.line(x+width,y-gap-length,x+width,y-gap);

    pdf.line(x-gap-length,y+height,x-gap,y+height);
    pdf.line(x,y+height+gap,x,y+height+gap+length);

    pdf.line(
        x+width+gap,y+height,
        x+width+gap+length,y+height
    );

    pdf.line(
        x+width,y+height+gap,
        x+width,y+height+gap+length
    );
}

function validatePrint(options){

    const width=Number(options.widthMM);
    const height=Number(options.heightMM);
    const dpi=Number(options.dpi);
    const bleed=Number(options.bleed);

    if(
        !Number.isFinite(width)||
        !Number.isFinite(height)||
        width<10||height<10||
        width>1000||height>1000||
        ![150,300,600].includes(dpi)||
        ![0,2,3,5].includes(bleed)
    ){
        throw new Error("Invalid print settings.");
    }

    return {width,height,dpi,bleed};
}

function printArtwork(c,dimensions,options){

    const {width,height,dpi,bleed}=validatePrint(options);

    const trim=rasterize(
        c,
        dimensions,
        pixels(width,dpi),
        pixels(height,dpi),
        {
            background:"#FFFFFF",
            fit:options.fit||"contain",
        }
    );

    const output=document.createElement("canvas");

    output.width=pixels(width+2*bleed,dpi);
    output.height=pixels(height+2*bleed,dpi);

    validateDimensions(output.width,output.height);

    const ctx=output.getContext("2d");

    ctx.fillStyle=typeof c.backgroundColor==="string"
        &&c.backgroundColor
        ?c.backgroundColor
        :"#FFFFFF";

    ctx.fillRect(0,0,output.width,output.height);

    ctx.drawImage(
        trim,
        (output.width-trim.width)/2,
        (output.height-trim.height)/2
    );

    return output;
}

export function exportPrintPDF(c,dimensions,options){

    const {width,height,bleed}=validatePrint(options);

    const artwork=printArtwork(c,dimensions,options);

    const margin=options.cropMarks?6:0;

    const pageWidth=width+2*bleed+2*margin;
    const pageHeight=height+2*bleed+2*margin;

    const pdf=new jsPDF({
        orientation:pageWidth>=pageHeight?"landscape":"portrait",
        unit:"mm",
        format:[pageWidth,pageHeight],
        compress:true,
    });

    pdf.setProperties({
        title:options.title||"AB Media Studio Design",
        creator:"AB Tech Media Studio",
    });

    pdf.addImage(
        artwork.toDataURL("image/png"),
        "PNG",
        margin,
        margin,
        width+2*bleed,
        height+2*bleed,
    );

    if(options.cropMarks){

        cropMarks(
            pdf,
            margin+bleed,
            margin+bleed,
            width,
            height,
            bleed,
        );
    }

    return pdf.output("blob");
}

export function sheetLayout(
    width,
    height,
    bleed=0,
    marks=true
){

    width=Number(width);
    height=Number(height);
    bleed=Number(bleed);

    if(
        !Number.isFinite(width)||
        !Number.isFinite(height)||
        !Number.isFinite(bleed)||
        width<10||
        height<10||
        bleed<0||
        bleed>5
    ){
        throw new Error("Invalid printing sheet dimensions.");
    }

    const pageWidth=210;
    const pageHeight=297;

    // A4_EIGHT_CARD_LAYOUT_V2
    const margin=8;
    const gap=marks?8:3;

    const outerWidth=width+2*bleed;
    const outerHeight=height+2*bleed;

    const columns=Math.floor(
        (pageWidth-2*margin+gap)/
        (outerWidth+gap)
    );

    const rows=Math.floor(
        (pageHeight-2*margin+gap)/
        (outerHeight+gap)
    );

    if(columns<1||rows<1){
        throw new Error(
            "Artwork does not fit on an A4 sheet."
        );
    }

    const totalWidth=
        columns*outerWidth+(columns-1)*gap;

    const totalHeight=
        rows*outerHeight+(rows-1)*gap;

    const startX=(pageWidth-totalWidth)/2;
    const startY=(pageHeight-totalHeight)/2;

    const positions=[];

    for(let row=0;row<rows;row++){

        for(let col=0;col<columns;col++){

            positions.push({
                x:startX+col*(outerWidth+gap),
                y:startY+row*(outerHeight+gap),
            });
        }
    }

    return {
        columns,
        rows,
        count:columns*rows,
        positions,
        pageWidth,
        pageHeight,
        outerWidth,
        outerHeight,
        margin,
        gap,
    };
}

export function exportPrintingSheet(
    c,
    dimensions,
    options,
    backImage=null
){

    const {width,height,bleed}=validatePrint(options);

    const layout=sheetLayout(
        width,height,bleed,options.cropMarks
    );

    const artwork=printArtwork(c,dimensions,options);

    const image=artwork.toDataURL("image/png");

    const pdf=new jsPDF({
        orientation:"portrait",
        unit:"mm",
        format:"a4",
        compress:true,
    });

    function drawPage(source,reverse=false){

        layout.positions.forEach(position=>{

            const x=reverse
                ?210-position.x-width-2*bleed
                :position.x;

            const y=position.y;

            pdf.addImage(
                source,
                "PNG",
                x,
                y,
                width+2*bleed,
                height+2*bleed,
            );

            if(options.cropMarks){

                cropMarks(
                    pdf,
                    x+bleed,
                    y+bleed,
                    width,
                    height,
                    bleed,
                );
            }
        });
    }

    drawPage(image);

    if(backImage){

        pdf.addPage("a4","portrait");

        drawPage(backImage,true);
    }

    return {
        blob:pdf.output("blob"),
        count:layout.count,
        pages:backImage?2:1,
    };
}

export async function exportBatch(c,dimensions,options){

    const zip=new JSZip();

    const name=safeName(options.title);

    for(const format of options.formats){

        if(format==="svg"){

            zip.file(
                `${name}.svg`,
                exportSVG(c,dimensions,options.transparent),
            );

        }else if(format==="pdf"){

            zip.file(
                `${name}.pdf`,
                exportPrintPDF(c,dimensions,options),
            );

        }else{

            const blob=await exportRaster(
                c,
                dimensions,
                {...options,format}
            );

            zip.file(
                `${name}.${format==="jpeg"?"jpg":format}`,
                blob,
            );
        }
    }

    zip.file(
        "export-information.txt",
        [
            "AB TECH MEDIA STUDIO",
            `Design: ${options.title}`,
            `Digital size: ${options.width} x ${options.height} px`,
            `Print size: ${options.widthMM} x ${options.heightMM} mm`,
            `Print resolution: ${options.dpi} DPI`,
            `Bleed: ${options.bleed} mm`,
            "Color space: RGB",
        ].join("\n")
    );

    return zip.generateAsync({
        type:"blob",
        compression:"DEFLATE",
        compressionOptions:{level:3},
    });
}
