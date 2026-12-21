import {useCallback,useEffect,useRef,useState} from 'react';
import {BookOpen,Film,FileText,ClipboardCheck,GraduationCap,CheckCircle2,RefreshCw,ChevronRight,Lock,Play} from 'lucide-react';
import api from '../../services/api';
import './LessonFactory.css';

const ROOT='academy/factory/';
const tabs=[['overview','Overview',GraduationCap],['learn','Learn',BookOpen],['video','Video',Film],['resources','Resources',FileText],['assessment','Assessment',ClipboardCheck]];
const message=e=>typeof e?.response?.data?.detail==='string'?e.response.data.detail:(e?.message||'Unable to complete the request.');
const formatContext=c=>['course','form','term','subject','module'].map(k=>c?.[k]).filter(Boolean).map(x=>typeof x==='object'?(x.title||x.name||''):String(x)).filter(Boolean).join(' · ');
const duration=n=>Number.isFinite(Number(n))?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'';
const relative=url=>url.replace(/^\/api\/media\//,'');

export default function LessonFactory({navigate}){
 const [catalog,setCatalog]=useState({projects:[],sources:[]}),[projectId,setProjectId]=useState(''),[source,setSource]=useState(''),[bank,setBank]=useState('');
 const [detail,setDetail]=useState(null),[job,setJob]=useState(null),[review,setReview]=useState(null),[tab,setTab]=useState('overview');
 const [loading,setLoading]=useState(true),[starting,setStarting]=useState(false),[error,setError]=useState(''),[publish,setPublish]=useState(null),[checking,setChecking]=useState(false),[downloading,setDownloading]=useState(false),[answers,setAnswers]=useState(false);
 const selected=useRef('');selected.current=projectId;
 const loadCatalog=useCallback(async()=>{setLoading(true);setError('');try{const {data}=await api.get(ROOT);setCatalog(data);setProjectId(p=>p||data.projects[0]?.id||'')}catch(e){setError(message(e))}finally{setLoading(false)}},[]);
 useEffect(()=>{loadCatalog()},[loadCatalog]);
 const loadDetail=useCallback(async(id)=>{
  if(!id)return;
  try{const {data}=await api.get(ROOT+'projects/'+id+'/');if(selected.current!==id)return;setDetail(data);setBank(b=>data.banks.some(x=>String(x.id)===b)?b:String(data.banks[0]?.id||''));const running=data.jobs.find(j=>['queued','processing'].includes(j.status));if(running)setJob(running);return data}catch(e){if(selected.current===id)setError(message(e))}
 },[]);
 useEffect(()=>{setDetail(null);setJob(null);setReview(null);setPublish(null);setBank('');setError('');setTab('overview');if(projectId)loadDetail(projectId)},[projectId,loadDetail]);
 const openReview=useCallback(async(id,project=selected.current)=>{
  try{const {data}=await api.get(ROOT+'assets/'+id+'/review/');if(selected.current!==project)return;setReview(data);setTab('overview');setAnswers(false);setPublish(null)}catch(e){if(selected.current===project)setError(message(e))}
 },[]);
 useEffect(()=>{
  if(!job||!['queued','processing'].includes(job.status))return;
  let disposed=false,timer;
  const poll=async()=>{
   try{const {data}=await api.get(ROOT+'jobs/'+job.id+'/');if(disposed)return;setJob(data);
    if(!['queued','processing'].includes(data.status)){await loadDetail(projectId);if(data.status==='completed'&&data.result?.asset_id)await openReview(data.result.asset_id,projectId);return}
   }catch(e){if(!disposed)setError('Connection interrupted. The background production job continues; status will retry.')}
   if(!disposed)timer=setTimeout(poll,3500)
  };timer=setTimeout(poll,3500);return()=>{disposed=true;clearTimeout(timer)}
 },[job?.id,job?.status,loadDetail,openReview,projectId]);
 const generate=async()=>{
  if(!projectId||!source||!bank)return;setStarting(true);setError('');setPublish(null);
  try{const {data}=await api.post(ROOT+'projects/'+projectId+'/generate/',{source_asset_id:source,bank_id:Number(bank)});setJob(data);
   if(data.status==='completed'&&data.result?.asset_id){await loadDetail(projectId);await openReview(data.result.asset_id,projectId)}
  }catch(e){setError(message(e))}finally{setStarting(false)}
 };
 const checkPublication=async()=>{if(!review)return;setChecking(true);setError('');try{const {data}=await api.post(ROOT+'assets/'+review.asset_id+'/publication-check/',{},{timeout:120000});setPublish(data)}catch(e){setError(message(e))}finally{setChecking(false)}};
 const publishLesson=async()=>{
  if(!review||review.stale)return;
  if(!window.confirm("Publish this reviewed lesson to "+review.destinations.lesson_title+"? Confirm you have permission to distribute the source video to Academy learners. Existing marks and student attempts will be preserved. No new Gemini generation will run."))return;
  setChecking(true);setError('');
  try{const {data}=await api.post(ROOT+'assets/'+review.asset_id+'/publish/',{confirmed:true,rights_confirmed:true},{timeout:600000});setPublish({published:true,receipt:data})}
  catch(e){setError(message(e))}finally{setChecking(false)}
 };
 const pdf=async()=>{setDownloading(true);setError('');try{const {data}=await api.get(relative(review.pdf_url),{responseType:'blob',timeout:120000});const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download='First Tech Academy - textbook.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000)}catch(e){setError(message(e))}finally{setDownloading(false)}};
 const active=['queued','processing'].includes(job?.status),project=catalog.projects.find(p=>p.id===projectId);
 return <div className="lf-shell">
  <header className="lf-header"><div><span className="lf-kicker">FIRST TECH ACADEMY</span><h1>Lesson Factory</h1><p>Generate a complete educational lesson from an authorized video.</p></div><div className="lf-header-icon"><GraduationCap size={34}/></div></header>
  {error&&<div className="lf-alert" role="alert">{error}</div>}
  <div className="lf-grid">
   <aside className="lf-card lf-control">
    <h2>Production</h2>
    <label>Official lesson<select value={projectId} disabled={active||starting||loading} onChange={e=>setProjectId(e.target.value)}><option value="">Select a lesson project</option>{catalog.projects.map(p=><option key={p.id} value={p.id}>{p.title} — {formatContext(p.context)}</option>)}</select></label>
    {project&&<div className="lf-context"><strong>{project.title}</strong><span>{formatContext(project.context)||project.programme}</span><small>Lesson #{project.lesson_id}</small></div>}
    {!catalog.projects.length&&!loading&&<p>Create an official curriculum project in Academy Studio first.</p>}
    <button className="lf-secondary" onClick={()=>navigate?.('academy')}>Open Academy Studio <ChevronRight size={16}/></button>
    <label>Source video<select value={source} disabled={active||starting} onChange={e=>setSource(e.target.value)}><option value="">Choose authorized source media</option>{catalog.sources.map(a=><option key={a.id} value={a.id}>{a.title} ({duration(a.duration)})</option>)}</select></label>
    <label>Official assessment<select value={bank} disabled={active||starting} onChange={e=>setBank(e.target.value)}><option value="">Choose lesson assessment</option>{detail?.banks.map(b=><option key={b.id} value={b.id}>{b.title} (#{b.id})</option>)}</select></label>
    <div className="lf-voice"><Lock size={17}/><div><strong>Charon</strong><span>Permanent Academy narration · English</span></div></div>
    <button className="lf-primary" disabled={!projectId||!source||!bank||active||starting} onClick={generate}><Play size={17}/>{active?'Generating lesson…':starting?'Starting…':'Generate complete lesson'}</button>
    {job&&<div className="lf-job"><div><strong>{job.stage||job.status}</strong><b>{Math.round(Number(job.progress)||0)}%</b></div><progress max="100" value={Number(job.progress)||0}/>{job.status==='failed'&&<p>{job.error||'Production failed. Check worker logs.'}</p>}{job.status==='completed'&&<span><CheckCircle2 size={15}/> {job.result?.reused?'Saved production reused':'Production completed'}</span>}</div>}
    <div className="lf-list-head"><h3>Saved lessons</h3><button className="lf-icon" title="Refresh saved lessons" onClick={()=>loadDetail(projectId)}><RefreshCw size={16}/></button></div>
    {detail?.assets.length?detail.assets.map(a=><button key={a.id} className={'lf-saved '+(review?.asset_id===a.id?'selected':'')} disabled={!a.ready} onClick={()=>openReview(a.id)}><Film size={18}/><div><strong>{a.title}</strong><small>{a.ready?(a.stale?'Previous revision':'Complete package ready'):'Video only — generate missing package'}</small></div><ChevronRight size={15}/></button>):<p className="lf-muted">Completed lesson packages will appear here.</p>}
   </aside>
   <section className="lf-card lf-preview">
    {!review?<div className="lf-empty"><BookOpen size={46}/><h2>Review a complete lesson</h2><p>Select a saved package or generate a lesson. Existing completed packages are reused without another Gemini request.</p></div>:<>
    <div className="lf-preview-head"><div><span className="lf-kicker"> {formatContext(review.curriculum)}</span><h2>{review.destinations.lesson_title}</h2><div className="lf-facts"><span>{review.counts.learn_sections} Learn sections</span><span>{review.counts.illustrations} illustrations</span><span>{review.counts.questions} questions</span></div></div><span className="lf-status">{review.stale?'Previous revision':review.illustration_status==='partial'?'Images incomplete':'Ready for review'}</span></div>
    <div className="lf-tabs" role="tablist">{tabs.map(([id,label,Icon])=><button key={id} role="tab" aria-selected={tab===id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={17}/>{label}</button>)}</div>
    <div className="lf-body" role="tabpanel">
    {tab==='overview'&&<><h3>Lesson overview</h3><p className="lf-prose">{review.overview}</p><h3>Learning objectives</h3><ol>{review.objectives.map((o,i)=><li key={i}><strong>{o.title}</strong><p>{o.description}</p></li>)}</ol></>}
    {tab==='learn'&&review.sections.map((s,i)=><article className="lf-section" key={i}><span className="lf-type">{s.type.replaceAll('_',' ')}</span><h3>{s.title}</h3>{s.image_url&&<img loading="lazy" src={s.image_url} alt={s.title}/>}<p className="lf-prose">{s.content}</p></article>)}
    {tab==='video'&&<><h3>Official narrated video</h3><video controls preload="metadata" playsInline src={review.video_url}/><p className="lf-muted">Charon · Academy branded video. The original generated video is reused.</p></>}
    {tab==='resources'&&<div className="lf-resource"><FileText size={40}/><div><h3>Illustrated textbook</h3><p>{review.counts.pdf_pages} pages · PDF</p><button className="lf-primary" onClick={pdf} disabled={downloading}>{downloading?'Downloading…':'Download textbook'}</button></div></div>}
    {tab==='assessment'&&<><div className="lf-assess-head"><h3>Generated question bank</h3><label><input type="checkbox" checked={answers} onChange={e=>setAnswers(e.target.checked)}/> Reveal director answer key</label></div>{review.questions.map((q,i)=><article className="lf-question" key={i}><h4>{i+1}. {q.question}</h4>{q.options.map((o,j)=><div key={j} className={'lf-choice '+(answers&&j===q.correct_index?'correct':'')}>{String.fromCharCode(65+j)}. {o}</div>)}{answers&&<p className="lf-answer">{q.explanation}</p>}</article>)}</>}
    </div>
    <footer className="lf-publish"><div><strong>Official curriculum destination</strong><p>{formatContext(review.curriculum)} · Lesson #{review.destinations.lesson_id} · Assessment #{review.destinations.bank_id}</p></div><div className="lf-publish-actions"><button className="lf-secondary" disabled={checking||review.stale} onClick={checkPublication}>Check destination</button><button className="lf-primary" disabled={checking||review.stale} onClick={publishLesson}>{checking?'Working…':'Publish complete lesson'}</button></div></footer>
    {publish?.published&&<div className="lf-success"><CheckCircle2 size={23}/><div><strong>{publish.receipt.already_published?'Already published — reused':'Lesson published successfully'}</strong><p>{publish.receipt.lesson_title} · Lesson #{publish.receipt.lesson_id} · Assessment #{publish.receipt.bank_id}</p><p>{publish.receipt.assessment?.note}</p><p>Gemini generation calls: 0</p></div></div>}
    {publish&&!publish.published&&<div className="lf-alert"><strong>{publish.ready?'Official destination verified':'Publication blocked'}</strong><p>{publish.assessment?.note}</p>{publish.blockers?.map((b,i)=><p key={i}>{b}</p>)}<p>No student data was changed by this check.</p></div>}
   </>}
   </section>
  </div>
 </div>
}
