import {
    Rect,
    Circle,
    Triangle,
    IText,
    Line,
} from "fabric";

export const categories = [
    {
        id:"lesson",
        name:"Academy lesson covers",
        count:10,
        width:1920,
        height:1080,
        title:"Understanding Computers",
        subtitle:"FORM 1 · TERM 1 · LESSON 1",
    },
    {
        id:"thumbnail",
        name:"YouTube thumbnails",
        count:15,
        width:1280,
        height:720,
        title:"Master Computer Skills",
        subtitle:"LEARN SOMETHING NEW",
    },
    {
        id:"social",
        name:"Social media advertisements",
        count:15,
        width:1080,
        height:1080,
        title:"Your Future Begins Here",
        subtitle:"BUILD SKILLS. UNLOCK OPPORTUNITIES.",
    },
    {
        id:"business",
        name:"Business cards",
        count:10,
        width:1050,
        height:600,
        title:"Your Name",
        subtitle:"Founder & Creative Director",
    },
    {
        id:"complimentary",
        name:"Complimentary cards",
        count:5,
        width:1050,
        height:600,
        title:"With Compliments",
        subtitle:"WITH OUR SINCERE APPRECIATION",
    },
    {
        id:"flyer",
        name:"Professional flyers",
        count:10,
        width:1240,
        height:1754,
        title:"Unlock Your Potential",
        subtitle:"ADMISSIONS OPEN",
    },
    {
        id:"certificate",
        name:"Certificates",
        count:10,
        width:1754,
        height:1240,
        title:"Certificate of Achievement",
        subtitle:"PROUDLY PRESENTED TO",
    },
    {
        id:"infographic",
        name:"Educational infographics",
        count:10,
        width:1080,
        height:1350,
        title:"How a Computer Works",
        subtitle:"LEARN · UNDERSTAND · PRACTICE",
    },
    {
        id:"banner",
        name:"Website banners",
        count:10,
        width:1920,
        height:600,
        title:"Build Skills. Unlock Opportunities.",
        subtitle:"FROM FOUNDATIONS TO EXPERTISE",
    },
    {
        id:"video",
        name:"Video title graphics",
        count:5,
        width:1920,
        height:1080,
        title:"Welcome to Your Lesson",
        subtitle:"YOUR LEARNING JOURNEY STARTS HERE",
    },
];

export const defaultBrands = [
    {
        id:"academy",
        name:"First Tech Academy",
        tagline:"Education. simplified.",
        primary:"#101D35",
        secondary:"#D5B36A",
        text:"#FFFFFF",
        headingFont:"Arial",
        bodyFont:"Arial",
    },
    {
        id:"bridge",
        name:"AB Tech Bridge",
        tagline:"Technology solutions",
        primary:"#10243D",
        secondary:"#D5B36A",
        text:"#FFFFFF",
        headingFont:"Arial",
        bodyFont:"Arial",
    },
    {
        id:"glance",
        name:"First Glance",
        tagline:"Love at first sight.",
        primary:"#111111",
        secondary:"#C9A66B",
        text:"#FFFFFF",
        headingFont:"Georgia",
        bodyFont:"Arial",
    },
];

const styles=[
    "Signature",
    "Editorial",
    "Modern",
    "Executive",
    "Minimal",
];

export const templates=categories.flatMap(category=>
    Array.from({length:category.count},(_,index)=>({
        ...category,
        category:category.id,
        id:`${category.id}-${index+1}`,
        name:`${styles[index%5]} ${String(index+1).padStart(2,"0")}`,
        variant:index,
    }))
);

function identify(object,name){
    object.set({
        id:crypto.randomUUID(),
        name,
        cornerColor:"#D5B36A",
        borderColor:"#D5B36A",
        transparentCorners:false,
    });
    return object;
}

export function createTemplate(template,brand){

    const w=template.width;
    const h=template.height;
    const u=Math.min(w,h);

    const primary=brand.primary;
    const gold=brand.secondary;
    const white=brand.text;

    const variant=template.variant%5;
    const alternate=Math.floor(template.variant/5)%3;

    const objects=[];

    const add=(object,name)=>{
        objects.push(identify(object,name));
    };

    const rect=(x,y,width,height,fill,extra={})=>
        new Rect({
            left:x,
            top:y,
            width,
            height,
            fill,
            strokeWidth:0,
            ...extra,
        });

    function text(value,x,y,size,color,extra={}){

        const object=new IText(value,{
            left:x,
            top:y,
            fontSize:size,
            fill:color,
            fontFamily:brand.headingFont||"Arial",
            fontWeight:"bold",
            lineHeight:1.12,
            ...extra,
        });

        const maxWidth=extra.maxWidth||w*.84;

        if(object.width>maxWidth){
            object.scale(maxWidth/object.width);
        }

        return object;
    }

    const centered=variant===1||variant===4;
    const x=centered?w/2:w*.08;
    const origin=centered?"center":"left";

    if(variant===0){

        add(rect(w*.78,0,w*.22,h,gold,{
            opacity:.12,
        }),"Accent panel");

        add(new Circle({
            left:w*.72,
            top:h*.35,
            radius:u*.34,
            fill:"transparent",
            stroke:gold,
            strokeWidth:3,
            opacity:.5,
        }),"Decorative circle");

    }else if(variant===1){

        add(rect(w*.035,h*.035,w*.93,h*.93,"transparent",{
            stroke:gold,
            strokeWidth:3,
        }),"Decorative border");

        add(rect(w*.35,h*.22,w*.30,4,gold),"Upper divider");

    }else if(variant===2){

        add(new Triangle({
            left:w*.62,
            top:h*.12,
            width:w*.55,
            height:h*.85,
            angle:15,
            fill:gold,
            opacity:.14,
        }),"Geometric accent");

    }else if(variant===3){

        add(rect(0,0,w*.035,h,gold),"Left accent");

        add(rect(w*.08,h*.74,w*.84,h*.0025,gold),"Divider");

    }else{

        add(rect(w*.42,h*.19,w*.16,5,gold),"Minimal accent");

        add(new Circle({
            left:w*.8,
            top:h*.76,
            radius:u*.15,
            fill:gold,
            opacity:.08,
        }),"Corner accent");
    }

    if(alternate===1){

        add(rect(0,h*.92,w,h*.08,gold,{
            opacity:.18,
        }),"Footer band");

    }else if(alternate===2){

        add(rect(w*.92,0,w*.08,h,gold,{
            opacity:.15,
        }),"Side band");
    }

    add(text(
        brand.name.toUpperCase(),
        x,h*.10,u*.035,gold,
        {
            originX:origin,
            charSpacing:100,
        }
    ),"Organization");

    add(text(
        template.subtitle,
        x,h*.30,u*.026,gold,
        {
            originX:origin,
            fontWeight:"normal",
            charSpacing:70,
        }
    ),"Subtitle");

    add(text(
        template.title,
        x,h*.40,u*.085,white,
        {
            originX:origin,
            maxWidth:w*.84,
        }
    ),"Main headline");

    if(template.category==="certificate"){

        add(text(
            "Recipient Name",
            x,h*.57,u*.065,gold,
            {originX:origin}
        ),"Recipient");

        add(text(
            "Date                         Authorized Signature",
            x,h*.76,u*.024,white,
            {
                originX:origin,
                fontWeight:"normal",
            }
        ),"Certificate details");

    }else if(template.category==="business"){

        add(text(
            "+234 000 000 0000\nhello@example.com\nwww.example.com",
            x,h*.63,u*.030,white,
            {
                originX:origin,
                fontWeight:"normal",
                fontFamily:brand.bodyFont||"Arial",
            }
        ),"Contact details");

    }else if(template.category==="infographic"){

        ["01  INPUT","02  PROCESSING","03  OUTPUT"].forEach((label,i)=>{

            const y=h*(.55+i*.105);

            add(rect(w*.08,y,w*.84,h*.085,gold,{
                opacity:.12,
                rx:12,
                ry:12,
            }),`Information panel ${i+1}`);

            add(text(
                label,w*.12,y+h*.024,u*.034,white
            ),`Information ${i+1}`);
        });

    }else{

        add(rect(
            centered?w*.35:w*.08,
            h*.65,
            w*.30,
            h*.075,
            gold,
            {rx:8,ry:8}
        ),"Highlight panel");

        add(text(
            template.category==="lesson"
                ?"START LEARNING"
                :"DISCOVER MORE",
            centered?w/2:w*.23,
            h*.67,
            u*.025,
            primary,
            {
                originX:"center",
                maxWidth:w*.27,
            }
        ),"Highlight text");
    }

    add(text(
        brand.tagline,
        x,h*.88,u*.026,white,
        {
            originX:origin,
            fontWeight:"normal",
            fontFamily:brand.bodyFont||"Arial",
        }
    ),"Brand slogan");

    return {
        width:w,
        height:h,
        background:primary,
        objects,
    };
}
