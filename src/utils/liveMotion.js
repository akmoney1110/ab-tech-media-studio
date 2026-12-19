const clamp = n => Math.max(0, Math.min(1,n));

export const motionEffects = new Set([
    "cinematic-dissolve",
    "slow-dissolve",
    "film-fade",
    "soft-flash",
    "focus-shift",
    "push-left",
    "push-right",
    "push-up",
    "push-down",
    "smooth-left",
    "smooth-right",
    "smooth-up",
    "smooth-down",
    "cinematic-zoom",
    "cover-left",
    "cover-right",
    "reveal-left",
    "reveal-right",
    "diagonal-sweep",
    "circular-reveal",
    "horizontal-opening",
    "vertical-opening",
]);

export function paintMotion(
    canvas,
    outgoing,
    incoming,
    effect,
    progress
){
    if(!canvas)return false;

    if(
        !outgoing ||
        !incoming ||
        outgoing.readyState<2 ||
        incoming.readyState<2
    ){
        canvas.style.opacity="0";
        return false;
    }

    const w=canvas.width;
    const h=canvas.height;
    const ctx=canvas.getContext("2d");

    if(!ctx)return false;

    const p=clamp(progress);
    const smooth=p*p*(3-2*p);

    function draw(video,x=0,y=0,scale=1,alpha=1){
        const vw=video.videoWidth;
        const vh=video.videoHeight;

        if(!vw||!vh)return;

        const ratio=Math.min(w/vw,h/vh)*scale;
        const dw=vw*ratio;
        const dh=vh*ratio;

        ctx.save();
        ctx.globalAlpha=alpha;

        ctx.drawImage(
            video,
            x+(w-dw)/2,
            y+(h-dh)/2,
            dw,
            dh
        );

        ctx.restore();
    }

    function reveal(x,y,width,height){
        ctx.save();
        ctx.beginPath();
        ctx.rect(x,y,width,height);
        ctx.clip();
        draw(incoming);
        ctx.restore();
    }

    ctx.clearRect(0,0,w,h);
    ctx.fillStyle="#000";
    ctx.fillRect(0,0,w,h);

    switch(effect){

        case "cinematic-dissolve":
        case "slow-dissolve":
            draw(outgoing);
            draw(
                incoming,0,0,1,
                effect==="slow-dissolve"?smooth:p
            );
            break;

        case "film-fade":
        case "soft-flash":
            ctx.fillStyle=effect==="soft-flash"
                ?"#fff":"#000";

            ctx.fillRect(0,0,w,h);

            if(p<.5){
                draw(outgoing,0,0,1,1-p*2);
            }else{
                draw(incoming,0,0,1,(p-.5)*2);
            }
            break;

        case "focus-shift":
            ctx.save();
            ctx.filter=`blur(${Math.sin(p*Math.PI)*12}px)`;
            draw(outgoing);
            draw(incoming,0,0,1,smooth);
            ctx.restore();
            break;

        case "push-left":
        case "smooth-left":{
            const t=effect.startsWith("smooth")?smooth:p;
            draw(outgoing,-w*t);
            draw(incoming,w*(1-t));
            break;
        }

        case "push-right":
        case "smooth-right":{
            const t=effect.startsWith("smooth")?smooth:p;
            draw(outgoing,w*t);
            draw(incoming,-w*(1-t));
            break;
        }

        case "push-up":
        case "smooth-up":{
            const t=effect.startsWith("smooth")?smooth:p;
            draw(outgoing,0,-h*t);
            draw(incoming,0,h*(1-t));
            break;
        }

        case "push-down":
        case "smooth-down":{
            const t=effect.startsWith("smooth")?smooth:p;
            draw(outgoing,0,h*t);
            draw(incoming,0,-h*(1-t));
            break;
        }

        case "cinematic-zoom":
            draw(outgoing,0,0,1+smooth*.25);
            draw(incoming,0,0,1.2-smooth*.2,smooth);
            break;

        case "cover-left":
            draw(outgoing);
            draw(incoming,w*(1-smooth));
            break;

        case "cover-right":
            draw(outgoing);
            draw(incoming,-w*(1-smooth));
            break;

        case "reveal-left":
            draw(outgoing);
            reveal(w*(1-smooth),0,w*smooth,h);
            break;

        case "reveal-right":
            draw(outgoing);
            reveal(0,0,w*smooth,h);
            break;

        case "diagonal-sweep":
            draw(outgoing);
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0,0);
            ctx.lineTo(w*2*p,0);
            ctx.lineTo(0,h*2*p);
            ctx.closePath();
            ctx.clip();
            draw(incoming);
            ctx.restore();
            break;

        case "circular-reveal":
            draw(outgoing);
            ctx.save();
            ctx.beginPath();
            ctx.arc(
                w/2,h/2,
                Math.hypot(w,h)/2*smooth,
                0,Math.PI*2
            );
            ctx.clip();
            draw(incoming);
            ctx.restore();
            break;

        case "horizontal-opening":
            draw(outgoing);
            reveal(
                w*(1-smooth)/2,
                0,w*smooth,h
            );
            break;

        case "vertical-opening":
            draw(outgoing);
            reveal(
                0,h*(1-smooth)/2,
                w,h*smooth
            );
            break;

        default:
            canvas.style.opacity="0";
            return false;
    }

    canvas.style.opacity="1";
    return true;
}
