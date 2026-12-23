'use client';
import {useLanguage} from "../language-provider";
import VoiceCommand from '../voice-command';
import {appendVoiceText} from '../../lib/voice';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {api,ApiError} from '../../lib/client-session';
type Draft={kind:'task'|'appointment'|'bill'|'clarify';title:string;notes:string;date:string|null;time:string|null;provider:string;priority:'low'|'normal'|'high'};
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export default function Assistant(){
 const {tr}=useLanguage();
 const [ready,setReady]=useState<boolean|null>(null),[signedIn,setSignedIn]=useState(false);
 const [voiceActive,setVoiceActive]=useState(false);
 const [message,setMessage]=useState(''),[draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 useEffect(()=>{void Promise.all([api<{aiConfigured:boolean}>('public-config'),api('me')]).then(([config])=>{setReady(config.aiConfigured);setSignedIn(true);}).catch(e=>{setReady(false);if(!(e instanceof ApiError&&e.status===401))setError(e.message);});},[]);
 async function run(fn:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 async function save(){if(!draft||!draft.title.trim())return;const input={title:draft.title,notes:draft.notes};
  if(draft.kind==='task')await api('tasks','POST',{...input,dueDate:draft.date||null,priority:draft.priority});
  else if(draft.kind==='appointment')await api('appointments','POST',{...input,provider:draft.provider,preferredDate:draft.date||null,preferredTime:draft.time||'',timeZone:zone});
  else return;
  setDraft(null);setMessage('');setNotice('Saved to your dashboard. No external action was taken.');
 }
 return <main className="workspace"><div className="workspace-heading"><div><h1>{tr("Assign a chore")}</h1><p className="muted">{tr("Tell Proxic what you need to do. Review the AI draft before saving it.")}</p></div><Link href="/dashboard" className="landing-secondary">{tr("Your dashboard")}</Link></div>
 {error&&<p role="alert" className="error status-banner">{tr(error)}</p>}{notice&&<p role="status" className="status-banner">{tr(notice)} <Link href="/dashboard" className="summary-link">{tr("View dashboard")}</Link></p>}
 {ready===null?<section className="card">{tr("Checking your account…")}</section>:!signedIn?<section className="card"><p>{tr("Sign in to use Proxic's AI assistant.")}</p><Link href="/dashboard" className="home-cta">{tr("Sign in")}</Link></section>:!ready?<section className="card"><p>{tr("OpenAI is not configured yet. You can still add tasks manually.")}</p><Link href="/dashboard" className="home-cta">{tr("Your dashboard")}</Link></section>:<>
 <form className="card" onSubmit={e=>{e.preventDefault();if(voiceActive||busy)return;void run(async()=>{setDraft(null);setDraft(await api<Draft>('ai/interpret','POST',{message,localDate:localDate(),timeZone:zone}));});}}><label>{tr("What should Proxic help with?")}<textarea required rows={4} minLength={3} maxLength={1600} readOnly={voiceActive} value={message} onChange={e=>setMessage(e.target.value)} placeholder={tr("Remind me to renew my vehicle registration next Friday")}/></label><VoiceCommand onTranscript={text=>setMessage(value=>appendVoiceText(value,text,1600))} onActiveChange={setVoiceActive} disabled={busy||message.length>=1600}/><p className="muted small">{tr("Your instruction is sent to OpenAI to create a draft. Avoid passwords, card numbers, account numbers or sensitive personal details. Limit: 20 drafts per account per day, subject to the app's shared daily limit.")}</p><button disabled={busy||voiceActive||!message.trim()}>{busy?tr("Preparing draft…"):tr("Prepare draft")}</button></form>
 {draft&&<section className="card result"><h2>{tr("Review your draft")}</h2>{draft.kind==='clarify'?<p>{draft.notes||tr("Please clarify your instruction.")}</p>:draft.kind==='bill'?<><h3>{draft.title}</h3><p>{draft.notes}</p><p className="muted">{tr("Record payment details manually and review your approval policy. No payment will be made.")}</p><Link href="/approvals" className="home-cta">{tr("Manage bill")}</Link></>:<form onSubmit={e=>{e.preventDefault();void run(save);}}>
 <label>{tr("Type")}<input readOnly value={draft.kind==='task'?tr("Daily task"):tr("Appointment request")}/></label>
 <label>{tr("Title")}<input required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
 <label>{draft.kind==='task'?tr("Due date"):tr("Preferred date")}<input type="date" value={draft.date??''} onChange={e=>setDraft({...draft,date:e.target.value||null})}/></label>
 {draft.kind==='appointment'?<><label>{tr("Preferred time (")}{zone})<input type="time" value={draft.time??''} onChange={e=>setDraft({...draft,time:e.target.value||null})}/></label><label>{tr("Provider or location")}<input maxLength={160} value={draft.provider} onChange={e=>setDraft({...draft,provider:e.target.value})}/></label></>:<label>{tr("Priority")}<select value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value as Draft['priority']})}><option value="low">{tr("Low")}</option><option value="normal">{tr("Normal")}</option><option value="high">{tr("High")}</option></select></label>}
 <label>{tr("Notes")}<textarea rows={3} maxLength={1200} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
 <button disabled={busy||!draft.title.trim()}>{tr("Confirm and save")}</button> <button className="secondary-button" type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("Discard")}</button>
 </form>}</section>}
 </>}
 </main>;
}
