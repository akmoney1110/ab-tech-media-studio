import AdvancedSubtitleControls, {captionPresets} from "./AdvancedSubtitleControls";
import {useEffect,useState,useRef} from 'react';
import api from '../services/api';
import {locateClip,timelineLayout} from '../utils/timeline';
import './SubtitleStudio.css';
const errorText=e=>e.response?.data?.detail||e.message||'Request failed';

function pageDuration(page) {
    return page?.enabled
        ? Number(page.duration || 5)
        : 0;
}

export function projectedCaptions(options, assets = []) {

    const tracks = options.subtitleTracks || {};
    const speed = Number(options.speed || 1);
    const mode = options.subtitleMode || "video";
    const layout = timelineLayout(options.clips || []);

    const intro = pageDuration(options.intro);
    const outro = pageDuration(options.outro);

    const mainDuration = layout.reduce(
        (total, c) =>
            total + (c.end - c.start) / c.speed,
        0
    ) / speed;

    const duration = intro + mainDuration + outro;

    const video = layout.flatMap(c =>
        (tracks[c.asset_id] || []).flatMap(q => {

            const a = Math.max(c.start, q.start);
            const b = Math.min(c.end, q.end);

            return b > a ? [{
                text: q.text,
                start: (
                    c.timelineStart
                    + (a - c.start) / c.speed
                ) / speed,
                end: (
                    c.timelineStart
                    + (b - c.start) / c.speed
                ) / speed,
            }] : [];
        })
    );

    const narration = [];

    if (mode !== "video") {

        for (const track of options.audio_tracks || []) {

            if (
                options.subtitleAudioAsset &&
                track.asset_id !== options.subtitleAudioAsset
            ) continue;

            if (Number(track.volume ?? 1) <= 0) continue;

            const asset = assets.find(
                a => a.id === track.asset_id
            );

            const sourceDuration = Number(
                asset?.duration ||
                track.subtitle_source_duration || 0
            );

            if (!(sourceDuration > 0)) continue;

            const offset = Number(track.offset || 0);
            const sourceStart = Number(track.source_start || 0);

            let length = Math.max(0, duration - offset);

            if (!track.loop) {
                length = Math.min(
                    length,
                    sourceDuration - sourceStart
                );
            }

            if (track.play_duration != null) {
                length = Math.min(
                    length,
                    Number(track.play_duration)
                );
            }

            if (!(length > 0)) continue;

            const sourceEnd = sourceStart + length;

            for (const cue of tracks[track.asset_id] || []) {

                const first = track.loop
                    ? Math.max(0, Math.floor(
                        (sourceStart - cue.end)
                        / sourceDuration
                    ))
                    : 0;

                const last = track.loop
                    ? Math.ceil(sourceEnd / sourceDuration)
                    : 1;

                for (let cycle = first; cycle < last; cycle++) {

                    const shift = cycle * sourceDuration;

                    const a = Math.max(
                        sourceStart, cue.start + shift
                    );

                    const b = Math.min(
                        sourceEnd, cue.end + shift
                    );

                    if (b <= a) continue;

                    narration.push({
                        text: cue.text,
                        start: offset + a - sourceStart - intro,
                        end: offset + b - sourceStart - intro,
                    });

                    if (narration.length >= 20000) break;
                }

                if (narration.length >= 20000) break;
            }

            if (narration.length >= 20000) break;
        }
    }

    const result = mode === "narration"
        ? narration
        : mode === "both"
            ? [...video, ...narration]
            : video;

    return result.sort((a,b) => a.start - b.start);
}

export function SubtitlePreview({
    options,
    position,
    assets = [],
}) {

    if (options.subtitleVisible === false) return null;

    const time = position / (options.speed || 1);

    const cues = projectedCaptions(options, assets)
        .filter(c => c.start <= time && time < c.end);

    if (!cues.length) return null;

    const s = {
        ...captionPresets.academy,
        ...(options.subtitleStyle || {}),
    };

    const alpha = Math.round(
        s.backgroundOpacity * 255
    ).toString(16).padStart(2, "0");

    const placement = s.position === "top"
        ? {top: `${s.margin}%`, bottom: "auto"}
        : s.position === "middle"
            ? {
                top: "50%",
                bottom: "auto",
                transform: "translateY(-50%)",
            }
            : {bottom: `${s.margin}%`, top: "auto"};

    return (
        <div className="ss-preview" style={placement}>
            <span style={{
                color: s.color,
                background: s.background + alpha,
                fontSize: `${s.size}cqw`,
                fontFamily: s.font,
                fontWeight: s.bold ? 700 : 400,
                fontStyle: s.italic ? "italic" : "normal",
                WebkitTextStroke: s.backgroundOpacity === 0
                    ? `${s.outline * s.size}cqw ${s.outlineColor}`
                    : "0",
                paintOrder: "stroke fill",
                textShadow: s.shadow > 0
                    ? `0 ${s.shadow * s.size}cqw 2px #000`
                    : "none",
            }}>
                {cues.map(c => c.text).join("\n")}
            </span>
        </div>
    );
}

function parseTime(t){const p=t.replace(',','.').split(':').map(Number);return p.reduce((a,b)=>a*60+b,0);}
function parseFile(text){return text.replace(/^\uFEFF/,'').replace(/\r/g,'').split(/\n\s*\n/).flatMap(block=>{const lines=block.split('\n');const i=lines.findIndex(l=>l.includes('-->'));if(i<0)return [];const [a,b]=lines[i].split('-->').map(x=>x.trim().split(/\s+/)[0]);return [{start:parseTime(a),end:parseTime(b),text:lines.slice(i+1).join('\n').trim()}];});}
function stamp(t,vtt){let n=Math.round(t*1000);const h=Math.floor(n/3600000);n%=3600000;const m=Math.floor(n/60000);n%=60000;const s=Math.floor(n/1000);return [h,m,s].map(x=>String(x).padStart(2,'0')).join(':')+(vtt?'.':',')+String(n%1000).padStart(3,'0');}
export default function SubtitleStudio({options,change,assets,asset,position,seek}){
 const [source,setSource]=useState(asset.id),[model,setModel]=useState('base'),[language,setLanguage]=useState(''),[jobs,setJobs]=useState([]),[job,setJob]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const tracks=options.subtitleTracks||{}, cues=tracks[source]||[], selected=assets.find(a=>a.id===source),style=options.subtitleStyle||{};
 const videoIds=new Set((options.clips||[]).map(c=>c.asset_id));
 const eligible=assets.filter(a=>videoIds.has(a.id)||a.asset_type==='audio');
 const isVideo=videoIds.has(source);
 const update=next=>change({subtitleTracks:{...tracks,[source]:next}});
 const load=()=>api.get('transcriptions/').then(r=>{if(alive.current)setJobs(r.data)}).catch(e=>{if(alive.current)setError(errorText(e))});
 useEffect(()=>{load();const timer=setInterval(load,4000);return()=>clearInterval(timer)},[]);
 async function generate(){setBusy(true);setError('');try{const r=await api.post('transcriptions/',{asset_id:source,model_name:model,language});setJob(r.data.id);await load()}catch(e){setError(errorText(e))}finally{setBusy(false)}}
 async function apply(id){setError('');try{const r=await api.get(`transcriptions/${id}/`);if(r.data.status!=='completed'||r.data.asset_id!==source)throw Error('Select the matching completed transcription.');update(r.data.captions||[])}catch(e){setError(errorText(e))}}
 function valid(list){return list.every(c=>Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start&&c.end<=Number(selected?.duration||0)+.001&&c.text.trim()&&c.text.length<=2000)}
 function download(vtt,project=false){const list=project?projectedCaptions(options,assets).map(c=>({...c,start:c.start+(options.intro?.enabled?Number(options.intro.duration):0),end:c.end+(options.intro?.enabled?Number(options.intro.duration):0)})):cues;if(!valid(cues)||!list.length){setError('Check caption text and timing first.');return}const body=(vtt?'WEBVTT\n\n':'')+list.map((c,i)=>(vtt?'':`${i+1}\n`)+`${stamp(c.start,vtt)} --> ${stamp(c.end,vtt)}\n${c.text}`).join('\n\n')+'\n';const url=URL.createObjectURL(new Blob([body],{type:vtt?'text/vtt':'application/x-subrip'}));const a=document.createElement('a');a.href=url;a.download=`${project?'timeline':'source'}-captions.${vtt?'vtt':'srt'}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 const active=jobs.find(j=>j.id===job)||jobs.find(j=>['queued','processing'].includes(j.status));
 return <div className="ss-panel"><h3>Subtitle Studio</h3><small>AI TRANSCRIPTION · SOURCE CAPTIONS</small><label>Media source<select value={source} onChange={e=>setSource(e.target.value)}>{eligible.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label><label>AI model<select value={model} onChange={e=>setModel(e.target.value)}>{['tiny','base','small','medium'].map(m=><option key={m}>{m}</option>)}</select></label><label>Language<select value={language} onChange={e=>setLanguage(e.target.value)}><option value="">Automatic</option>{['en','fr','es','ar','de','pt','yo','ha'].map(l=><option key={l}>{l}</option>)}</select></label><button type="button" className="pe-primary" disabled={busy||!!jobs.find(j=>['queued','processing'].includes(j.status))} onClick={generate}>Generate subtitles</button>{active&&<div>{active.status} · {active.progress}%<progress max="100" value={active.progress}/>{active.error_message}</div>}{jobs.filter(j=>j.asset_id===source&&j.status==='completed').map(j=><button type="button" key={j.id} onClick={()=>apply(j.id)}>Load {j.caption_count} captions · {new Date(j.created_at).toLocaleString()}</button>)}<p className="pe-note">{isVideo?'Video captions follow source trims, splits and reordering.':'Add this audio to the Audio Mixer and select Replacement narration as your caption source.'}</p><label>Import SRT / VTT<input type="file" accept=".srt,.vtt" onChange={async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2000000)throw Error('File too large');const list=parseFile(await f.text());if(!list.length||!valid(list))throw Error('Invalid caption file or timing');update(list)}catch(err){setError(errorText(err))}e.target.value=''}}/></label><button type="button" onClick={()=>{const c=locateClip(options.clips||[],position);const start=c?.asset_id===source?c.sourceTime:0;const end=Math.min(start+3,Number(selected?.duration||0));if(end>start)update([...cues,{start,end,text:'New caption'}])}}>+ Add caption</button><div className="ss-cues">{cues.map((c,i)=><div className="ss-cue" key={i}><div className="ss-row">{['start','end'].map(k=><label key={k}>{k}<input type="number" min="0" step="0.01" value={c[k]} onChange={e=>update(cues.map((q,n)=>n===i?{...q,[k]:Number(e.target.value)}:q))}/></label>)}</div><textarea value={c.text} maxLength={2000} onChange={e=>update(cues.map((q,n)=>n===i?{...q,text:e.target.value}:q))}/><div className="ss-row"><button type="button" onClick={()=>{const clip=timelineLayout(options.clips||[]).find(x=>x.asset_id===source&&x.start<c.end&&x.end>c.start);if(clip)seek(clip.timelineStart+(Math.max(c.start,clip.start)-clip.start)/clip.speed)}}>Seek</button><button type="button" onClick={()=>update(cues.filter((_,n)=>n!==i))}>Delete</button></div></div>)}</div><label><input type="checkbox" checked={options.subtitleVisible!==false} onChange={e=>change({subtitleVisible:e.target.checked})}/> Show captions</label><AdvancedSubtitleControls options={options} change={change} assets={assets}/><div className="ss-row"><button type="button" onClick={()=>download(false)}>SRT</button><button type="button" onClick={()=>download(true)}>VTT</button></div><button type="button" onClick={()=>download(false,true)}>Download timeline SRT</button>{error&&<div className="pe-error">{error}</div>}<p className="pe-note">Save the project to retain edits. Visible video captions are permanently included in MP4 exports.</p></div>
}
