'use client';
import Link from 'next/link';
import PhoneSignIn from './phone-signin';
import {useEffect,useState} from 'react';
import {api,ApiError,firebaseRequest,type PublicConfig} from '../../lib/client-session';

type Profile={uid:string;displayName:string;email:string;emailVerified:boolean;phoneNumber:string};
type Task={id:string;title:string;notes:string;dueDate:string|null;priority:'low'|'normal'|'high';status:'pending'|'in_progress'|'completed'};
type Appointment={id:string;title:string;provider:string;preferredDate:string|null;preferredTime:string;timeZone:string;notes:string;status:'requested'|'confirmed'|'cancelled'};
type TaskForm={title:string;notes:string;dueDate:string;priority:Task['priority']};
type AppointmentForm={title:string;provider:string;preferredDate:string;preferredTime:string;notes:string;timeZone:string};
const emptyTask:TaskForm={title:'',notes:'',dueDate:'',priority:'normal'};
const emptyAppointment=():AppointmentForm=>({title:'',provider:'',preferredDate:'',preferredTime:'',notes:'',timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
const day=(date:string|null)=>date?new Date(date.slice(0,10)+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
const labels={pending:'Pending',in_progress:'In progress',completed:'Completed',requested:'Requested',confirmed:'Confirmed by you',cancelled:'Cancelled'};
const message=(e:unknown)=>e instanceof Error?e.message:'Request failed. Try again.';

export default function Dashboard(){
 const [profile,setProfile]=useState<Profile|null>(null);
 const [config,setConfig]=useState<PublicConfig|null>(null);
 const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const [mode,setMode]=useState<'signin'|'signup'|'reset'|'phone'>('signin');
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [showPassword,setShowPassword]=useState(false);
 const [name,setName]=useState('');
 const [resending,setResending]=useState(false);const [verifyPassword,setVerifyPassword]=useState('');
 const [tasks,setTasks]=useState<Task[]>([]);const [appointments,setAppointments]=useState<Appointment[]>([]);
 const [billCount,setBillCount]=useState(0);const [approvalCount,setApprovalCount]=useState(0);
 const [task,setTask]=useState<TaskForm>(emptyTask);const [editTask,setEditTask]=useState<string|null>(null);
 const [appointment,setAppointment]=useState<AppointmentForm>(emptyAppointment);const [editAppointment,setEditAppointment]=useState<string|null>(null);
 async function load(){
   const p=await api<Profile>('me');
   const [t,a,b,pending]=await Promise.all([api<Task[]>('tasks'),api<Appointment[]>('appointments'),api<{id:string}[]>('bills'),api<{status:string}[]>('approvals')]);
   setProfile(p);setName(p.displayName);setTasks(t);setAppointments(a);setBillCount(b.length);setApprovalCount(pending.filter(x=>x.status==='PENDING').length);
 }
 useEffect(()=>{let active=true;async function init(){try{setConfig(await api<PublicConfig>('public-config'));await load();}catch(e){if(active&&!(e instanceof ApiError&&e.status===401))setError(message(e));}finally{if(active)setLoading(false);}}void init();return()=>{active=false;};},[]);
 function clear(){setProfile(null);setTasks([]);setAppointments([]);setName('');setPassword('');setEmail('');setBillCount(0);setApprovalCount(0);setTask(emptyTask);setAppointment(emptyAppointment());setEditTask(null);setEditAppointment(null);setMode('signin');setResending(false);setVerifyPassword('');}
 async function run(action:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await action();}catch(e){if(e instanceof ApiError&&e.status===401&&profile){clear();setError('Your session expired. Please sign in again.');}else setError(message(e));}finally{setBusy(false);}}
 async function authenticate(){
   const key=config?.firebaseWebApiKey;if(!key)throw new Error('Sign-in is not configured.');
   if(mode==='reset'){
     try{await firebaseRequest(key,'sendOobCode',{requestType:'PASSWORD_RESET',email:email.trim()});}catch{ /* avoid revealing whether an account exists */ }
     setNotice('If an account exists for that email, you should receive password reset instructions.');setMode('signin');return;
   }
   const response=await firebaseRequest(key,mode==='signup'?'signUp':'signInWithPassword',{email:email.trim(),password,returnSecureToken:true});
   setPassword('');
   if(!response.idToken)throw new Error('Unable to authenticate.');
   await api('session','POST',undefined,response.idToken);
   if(mode==='signup'){
     try{await firebaseRequest(key,'sendOobCode',{requestType:'VERIFY_EMAIL',idToken:response.idToken});setNotice('Account created. A verification email was requested. Check your inbox and spam folder.');}catch{setNotice('Account created. Verification email could not be sent. Use Resend verification email below.');}
   }
   await load();
 }
 async function resendVerification(){
   const key=config?.firebaseWebApiKey;
   if(!profile||!key)throw new Error('Sign in to your account first.');
   const enteredPassword=verifyPassword;setVerifyPassword('');
   const response=await firebaseRequest(key,'signInWithPassword',{email:profile.email,password:enteredPassword,returnSecureToken:true});
   if(!response.idToken)throw new Error('Password confirmation failed.');
   const fresh=await api<Profile>('me','GET',undefined,response.idToken);
   if(fresh.uid!==profile.uid)throw new Error('Account mismatch. Sign in again.');
   await api('session','POST',undefined,response.idToken);
   setProfile(fresh);setResending(false);
   if(fresh.emailVerified){setNotice('Your email address is already verified.');return;}
   await firebaseRequest(key,'sendOobCode',{requestType:'VERIFY_EMAIL',idToken:response.idToken});
   setNotice('A new verification email was requested. Check your inbox and spam folder. Delivery may take a few minutes.');
 }
 async function refreshTasks(){setTasks(await api<Task[]>('tasks'));}
 async function refreshAppointments(){setAppointments(await api<Appointment[]>('appointments'));}
 function resetTask(){setTask(emptyTask);setEditTask(null);}
 function resetAppointment(){setAppointment(emptyAppointment());setEditAppointment(null);}
 const available=config?.authConfigured&&config.firebaseWebApiKey;
 return <main className="workspace">
   <div className="workspace-heading"><div><h1>{profile?'Your dashboard':'Your Proxic account'}</h1><p className="muted">{profile?'Manage your bills, daily tasks and appointment requests in one place.':'Sign in or create an account to save and manage your daily chores.'}</p></div>{profile&&<button className="secondary-button" disabled={busy} onClick={()=>void run(async()=>{await api('session','DELETE');clear();setNotice('Signed out.');})}>Sign out</button>}</div>
   <div aria-live="polite">{error&&<p role="alert" className="error status-banner">{error}</p>}{notice&&<p role="status" className="status-banner">{notice}</p>}</div>
   {loading?<div className="card">Checking secure account access…</div>:!profile?
     <section className="card account-form">{mode==='phone'&&config?<PhoneSignIn config={config} onSignedIn={async()=>{await load();setNotice('Phone verified. You are signed in.');}} onBack={()=>{setMode('signin');setError('');setNotice('');}}/>: <><h2>{mode==='signup'?'Create your account':mode==='reset'?'Reset your password':'Sign in'}</h2>
       {!available?<p className="muted">Account access is currently unavailable. Please try again later.</p>:<form onSubmit={e=>{e.preventDefault();void run(authenticate);}}>
         <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required maxLength={254}/></label>
         {mode!=='reset'&&<label>Password<div className="password-row"><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} minLength={mode==='signup'?8:1} maxLength={4096} autoComplete={mode==='signup'?'new-password':'current-password'} required/><button type="button" className="secondary-button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?'Hide':'Show'}</button></div></label>}
         <button disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='reset'?'Send reset email':'Sign in'}</button>
       </form>}
       <div className="account-options">
       {mode==='signin'&&<button className="secondary-button" disabled={busy} onClick={()=>{setMode('phone');setPassword('');setError('');setNotice('');}}>Continue with phone</button>}
       {mode!=='signin'&&<button className="text-button" disabled={busy} onClick={()=>{setMode('signin');setError('');setPassword('');}}>Back to sign in</button>}
       {mode==='signin'&&<><button className="text-button" disabled={busy} onClick={()=>{setMode('signup');setError('');setPassword('');}}>Create an account</button><button className="text-button" disabled={busy} onClick={()=>{setMode('reset');setError('');setPassword('');}}>Forgot password?</button></>}
       </div></>}
     </section>:
     <>
       {profile.email&&!profile.emailVerified&&<section className="card verification-card"><div className="record-title"><div><strong>Verify your email</strong><p className="muted small">Verification requested for {profile.email}. Check your inbox and spam folder.</p></div>{!resending&&<button className="secondary-button" disabled={busy} onClick={()=>{setResending(true);setError('');setNotice('');}}>Resend verification email</button>}</div>
       {resending&&<form onSubmit={e=>{e.preventDefault();void run(resendVerification);}}><label>Confirm your Proxic password<input type="password" autoComplete="current-password" required maxLength={4096} value={verifyPassword} onChange={e=>setVerifyPassword(e.target.value)}/></label><p className="muted small">Confirm your password to request a new email or refresh your verified status.</p><div className="actions"><button disabled={busy}>Confirm and resend</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>{setResending(false);setVerifyPassword('');}}>Cancel</button></div></form>}</section>}
       <section className="workspace-summary" aria-label="Account overview">
         <a href="#tasks" className="summary-card"><span>Open tasks</span><strong>{tasks.filter(t=>t.status!=='completed').length}</strong><span className="summary-link">Manage tasks</span></a>
         <a href="#appointments" className="summary-card"><span>Appointment requests</span><strong>{appointments.filter(a=>a.status==='requested').length}</strong><span className="summary-link">Manage appointments</span></a>
         <Link href="/approvals" className="summary-card"><span>Recorded bills</span><strong>{billCount}</strong><span className="summary-link">{approvalCount} pending payment approvals</span></Link>
       </section>
       <div className="workspace-toolbar"><Link className="home-cta" href="/assistant">Assign with AI</Link><a className="landing-secondary" href="#tasks">Add task manually</a><Link className="landing-secondary" href="/calendar">Google Calendar</Link><a className="landing-secondary" href="#appointments">Request an appointment</a><Link href="/approvals" className="landing-secondary">Manage bills</Link></div>
       <section className="workspace-section" id="tasks">
         <div className="section-heading"><div><h2>Daily tasks</h2><p className="muted">Save chores, errands and deadlines. Update their progress at any time.</p></div></div>
         <div className="workspace-columns">
           <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{await api(editTask?'tasks/'+editTask:'tasks',editTask?'PATCH':'POST',{...task,dueDate:task.dueDate||null});resetTask();await refreshTasks();setNotice('Task saved.');});}}>
             <h3>{editTask?'Edit task':'New task'}</h3><label>Task title<input required maxLength={160} value={task.title} onChange={e=>setTask({...task,title:e.target.value})} placeholder="Renew vehicle registration"/></label>
             <div className="form-split"><label>Due date<input type="date" value={task.dueDate} onChange={e=>setTask({...task,dueDate:e.target.value})}/></label><label>Priority<select value={task.priority} onChange={e=>setTask({...task,priority:e.target.value as Task['priority']})}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label></div>
             <label>Notes (optional)<textarea rows={3} maxLength={2000} value={task.notes} onChange={e=>setTask({...task,notes:e.target.value})} placeholder="Add details or instructions"/></label>
             <div className="actions"><button disabled={busy}>{editTask?'Save changes':'Save task'}</button>{editTask&&<button type="button" className="secondary-button" disabled={busy} onClick={resetTask}>Cancel edit</button>}</div>
           </form>
           <div className="card record-list"><h3>Saved tasks</h3>{!tasks.length?<p className="muted">No tasks yet. Add your first chore.</p>:tasks.map(t=><article className="record" key={t.id}><div className="record-title"><strong>{t.title}</strong><span className={'record-status '+t.status}>{labels[t.status]}</span></div><p className="muted small">{t.dueDate?'Due '+day(t.dueDate)+' · ':''}{t.priority[0].toUpperCase()+t.priority.slice(1)} priority</p>{t.notes&&<p className="record-notes">{t.notes}</p>}<label className="status-label">Status<select aria-label={'Status for '+t.title} value={t.status} disabled={busy} onChange={e=>{const status=e.target.value;void run(async()=>{await api('tasks/'+t.id,'PATCH',{status});await refreshTasks();setNotice('Task status updated.');});}}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label><div className="actions"><button className="secondary-button" disabled={busy} onClick={()=>{setEditTask(t.id);setTask({title:t.title,notes:t.notes,dueDate:t.dueDate?.slice(0,10)||'',priority:t.priority});}}>Edit</button><button className="text-button danger-text" disabled={busy} onClick={()=>{if(confirm('Delete this task?'))void run(async()=>{await api('tasks/'+t.id,'DELETE');if(editTask===t.id)resetTask();await refreshTasks();setNotice('Task deleted.');});}}>Delete</button></div></article>)}</div>
         </div>
       </section>
       <section className="workspace-section" id="appointments">
         <div className="section-heading"><div><h2>Appointment requests</h2><p className="muted">Record preferred appointment details. Proxic does not contact or book with providers yet.</p></div></div>
         <div className="workspace-columns">
           <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{await api(editAppointment?'appointments/'+editAppointment:'appointments',editAppointment?'PATCH':'POST',{...appointment,preferredDate:appointment.preferredDate||null});resetAppointment();await refreshAppointments();setNotice('Appointment request saved. No external booking was made.');});}}>
             <h3>{editAppointment?'Edit request':'New appointment request'}</h3><label>Appointment<input required maxLength={160} value={appointment.title} onChange={e=>setAppointment({...appointment,title:e.target.value})} placeholder="Dentist checkup"/></label>
             <label>Provider or location (optional)<input maxLength={160} value={appointment.provider} onChange={e=>setAppointment({...appointment,provider:e.target.value})}/></label>
             <div className="form-split"><label>Preferred date<input type="date" value={appointment.preferredDate} onChange={e=>setAppointment({...appointment,preferredDate:e.target.value})}/></label><label>Preferred time<input type="time" value={appointment.preferredTime} onChange={e=>setAppointment({...appointment,preferredTime:e.target.value})}/></label></div>
             <label>Time zone<input maxLength={100} value={appointment.timeZone} onChange={e=>setAppointment({...appointment,timeZone:e.target.value})}/></label>
             <label>Notes (optional)<textarea rows={3} maxLength={2000} value={appointment.notes} onChange={e=>setAppointment({...appointment,notes:e.target.value})} placeholder="Avoid sensitive details"/></label>
             <div className="actions"><button disabled={busy}>{editAppointment?'Save changes':'Save request'}</button>{editAppointment&&<button type="button" className="secondary-button" onClick={resetAppointment} disabled={busy}>Cancel edit</button>}</div>
           </form>
           <div className="card record-list"><h3>Saved appointment requests</h3>{!appointments.length?<p className="muted">No appointment requests yet.</p>:appointments.map(a=><article className="record" key={a.id}><div className="record-title"><strong>{a.title}</strong><span className={'record-status '+a.status}>{labels[a.status]}</span></div>{a.provider&&<p>{a.provider}</p>}<p className="muted small">{[day(a.preferredDate),a.preferredTime,a.timeZone].filter(Boolean).join(' · ')||'No preferred schedule'}</p>{a.notes&&<p className="record-notes">{a.notes}</p>}<label className="status-label">Status<select aria-label={'Status for '+a.title} value={a.status} disabled={busy} onChange={e=>{const status=e.target.value;if(status==='confirmed'&&!confirm('Mark confirmed only if you have independently confirmed this appointment with the provider. Continue?'))return;void run(async()=>{await api('appointments/'+a.id,'PATCH',{status});await refreshAppointments();setNotice('Request status updated.');});}}><option value="requested">Requested</option><option value="confirmed">Confirmed by you</option><option value="cancelled">Cancelled</option></select></label><div className="actions"><button className="secondary-button" disabled={busy} onClick={()=>{setEditAppointment(a.id);setAppointment({title:a.title,provider:a.provider,preferredDate:a.preferredDate?.slice(0,10)||'',preferredTime:a.preferredTime,notes:a.notes,timeZone:a.timeZone});}}>Edit</button><button className="text-button danger-text" disabled={busy} onClick={()=>{if(confirm('Delete this appointment request?'))void run(async()=>{await api('appointments/'+a.id,'DELETE');if(editAppointment===a.id)resetAppointment();await refreshAppointments();setNotice('Appointment request deleted.');});}}>Delete</button></div></article>)}</div>
         </div>
       </section>
       <section className="workspace-section" id="account"><h2>Account settings</h2><form className="card account-form" onSubmit={e=>{e.preventDefault();void run(async()=>{setProfile(await api<Profile>('me','PATCH',{displayName:name}));setNotice('Profile saved.');});}}><label>Display name<input value={name} onChange={e=>setName(e.target.value)} maxLength={80} autoComplete="name"/></label><p>{profile.phoneNumber?'Phone: '+profile.phoneNumber:'Email: '+profile.email}</p>{profile.phoneNumber&&<p className="muted small">Phone number verified.</p>}{profile.email&&<p className="muted small">{profile.emailVerified?'Email verified.':'Email not verified. If you have verified your email, sign out and back in to refresh your status.'}</p>}<button disabled={busy}>Save profile</button></form></section>
     </>}
 </main>;
}
