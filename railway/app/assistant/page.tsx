'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {api,ApiError} from '../../lib/client-session';
type Draft={kind:'task'|'appointment'|'bill'|'clarify';title:string;notes:string;date:string|null;time:string|null;provider:string;priority:'low'|'normal'|'high'};
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export default function Assistant(){
 const [ready,setReady]=useState<boolean|null>(null),[signedIn,setSignedIn]=useState(false);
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
 return <main className="workspace"><div className="workspace-heading"><div><h1>Assign a chore</h1><p className="muted">Tell Proxic what you need to do. Review the AI draft before saving it.</p></div><Link href="/dashboard" className="landing-secondary">Your dashboard</Link></div>
 {error&&<p role="alert" className="error status-banner">{error}</p>}{notice&&<p role="status" className="status-banner">{notice} <Link href="/dashboard" className="summary-link">View dashboard</Link></p>}
 {ready===null?<section className="card">Checking your account…</section>:!signedIn?<section className="card"><p>Sign in to use Proxic's AI assistant.</p><Link href="/dashboard" className="home-cta">Sign in</Link></section>:!ready?<section className="card"><p>OpenAI is not configured yet. You can still add tasks manually.</p><Link href="/dashboard" className="home-cta">Your dashboard</Link></section>:<>
 <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{setDraft(null);setDraft(await api<Draft>('ai/interpret','POST',{message,localDate:localDate(),timeZone:zone}));});}}><label>What should Proxic help with?<textarea required rows={4} minLength={3} maxLength={1600} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Remind me to renew my vehicle registration next Friday"/></label><p className="muted small">Your instruction is sent to OpenAI to create a draft. Avoid passwords, card numbers, account numbers or sensitive personal details. Limit: 20 drafts per account per day, subject to the app's shared daily limit.</p><button disabled={busy||!message.trim()}>{busy?'Preparing draft…':'Prepare draft'}</button></form>
 {draft&&<section className="card result"><h2>Review your draft</h2>{draft.kind==='clarify'?<p>{draft.notes||'Please clarify your instruction.'}</p>:draft.kind==='bill'?<><h3>{draft.title}</h3><p>{draft.notes}</p><p className="muted">Record payment details manually and review your approval policy. No payment will be made.</p><Link href="/approvals" className="home-cta">Manage bill</Link></>:<form onSubmit={e=>{e.preventDefault();void run(save);}}>
 <label>Type<input readOnly value={draft.kind==='task'?'Daily task':'Appointment request'}/></label>
 <label>Title<input required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
 <label>{draft.kind==='task'?'Due date':'Preferred date'}<input type="date" value={draft.date??''} onChange={e=>setDraft({...draft,date:e.target.value||null})}/></label>
 {draft.kind==='appointment'?<><label>Preferred time ({zone})<input type="time" value={draft.time??''} onChange={e=>setDraft({...draft,time:e.target.value||null})}/></label><label>Provider or location<input maxLength={160} value={draft.provider} onChange={e=>setDraft({...draft,provider:e.target.value})}/></label></>:<label>Priority<select value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value as Draft['priority']})}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>}
 <label>Notes<textarea rows={3} maxLength={1200} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
 <button disabled={busy||!draft.title.trim()}>Confirm and save</button> <button className="secondary-button" type="button" disabled={busy} onClick={()=>setDraft(null)}>Discard</button>
 </form>}</section>}
 </>}
 </main>;
}
