'use client';
import {useLanguage} from "../language-provider";
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {api,ApiError} from '../../lib/client-session';
type Appointment={id:string;title:string;provider:string;preferredDate:string|null;preferredTime:string;timeZone:string;status:string};
type EventLink={appointmentId:string;eventUrl:string|null;startsAt:string;endsAt:string};
type CalendarState={configured:boolean;connected:boolean;events:EventLink[]};
type Slot={appointmentId:string;date:string;time:string;timeZone:string;durationMinutes:number};
type Availability={available:boolean;startsAt:string;endsAt:string};
const defaults:Slot={appointmentId:'',date:'',time:'',timeZone:'America/Los_Angeles',durationMinutes:30};
export default function Calendar(){
 const {tr,locale}=useLanguage();
 const [state,setState]=useState<CalendarState|null>(null),[signedOut,setSignedOut]=useState(false),[appointments,setAppointments]=useState<Appointment[]>([]);
 const [slot,setSlot]=useState<Slot>(defaults),[checked,setChecked]=useState<Availability|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function refresh(){const [c,a]=await Promise.all([api<CalendarState>('calendar'),api<Appointment[]>('appointments')]);setState(c);setAppointments(a);}
 useEffect(()=>{setSlot(s=>({...s,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}));const q=new URLSearchParams(window.location.search);if(q.get('connection')==='connected')setNotice('Google Calendar connected.');if(q.get('connection')==='error')setError('Google authorization was not completed. Please try connecting again.');void refresh().catch(e=>{if(e instanceof ApiError&&e.status===401)setSignedOut(true);else setError(e.message);});},[]);
 async function run(fn:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 function update(p:Partial<Slot>){setSlot(s=>({...s,...p}));setChecked(null);}
 function select(id:string){const a=appointments.find(a=>a.id===id);update({appointmentId:id,date:a?.preferredDate?.slice(0,10)||'',time:a?.preferredTime||'',timeZone:a?.timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});}
 const pending=appointments.filter(a=>a.status!=='cancelled'&&!state?.events.some(e=>e.appointmentId===a.id));
 return <main className="workspace"><div className="workspace-heading"><div><h1>{tr("Google Calendar")}</h1><p className="muted">{tr("Check availability and add a saved appointment request to your own calendar.")}</p></div><Link href="/dashboard#appointments" className="landing-secondary">{tr("Appointment requests")}</Link></div>
 {error&&<p role="alert" className="error status-banner">{tr(error)}</p>}{notice&&<p role="status" className="status-banner">{tr(notice)}</p>}
 {signedOut?<section className="card"><p>{tr("Sign in to connect your own Google Calendar.")}</p><Link className="home-cta" href="/dashboard">{tr("Sign in")}</Link></section>:!state?<section className="card">{tr("Checking calendar access…")}</section>:!state.configured?<section className="card"><h2>{tr("Calendar setup pending")}</h2><p>{tr("Google Calendar credentials have not been configured. You can still save appointment requests.")}</p><Link href="/dashboard#appointments" className="home-cta">{tr("Manage requests")}</Link></section>:!state.connected?<section className="card"><h2>{tr("Connect your calendar")}</h2><p>{tr("Choose your Google account and grant Proxic access to check availability and add events. No invitations are sent and no business bookings are made.")}</p><p className="muted small">{tr("Proxic stores an encrypted connection token on the server. You can disconnect access at any time.")}</p><button disabled={busy} onClick={()=>void run(async()=>{if(window.location.origin!=='https://proxic.app'){window.location.href='https://proxic.app/calendar';return;}const r=await api<{url:string}>('calendar/connect','POST');window.location.href=r.url;})}>{tr("Connect Google Calendar")}</button></section>:<>
 <section className="card"><div className="record-title"><h2>{tr("Calendar connected")}</h2><button className="secondary-button" disabled={busy} onClick={()=>{if(confirm(tr("Disconnect Proxic from your Google Calendar? Existing calendar events will remain.")))void run(async()=>{await api('calendar/disconnect','POST');setChecked(null);await refresh();setNotice('Calendar disconnected.');});}}>{tr("Disconnect")}</button></div><p className="muted">{tr("Proxic checks your primary calendar only. It does not confirm availability with the appointment provider.")}</p></section>
 <form className="card result" onSubmit={e=>{e.preventDefault();void run(async()=>{setChecked(await api<Availability>('calendar/availability','POST',slot));});}}><h2>{tr("Check a time")}</h2>
 <label>{tr("Saved appointment request")}<select required value={slot.appointmentId} onChange={e=>select(e.target.value)}><option value="">{tr("Choose an appointment")}</option>{pending.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
 {!pending.length&&<p className="muted">{tr("No unscheduled requests. ")}<Link className="summary-link" href="/dashboard#appointments">{tr("Create a request")}</Link>.</p>}
 <div className="form-split"><label>{tr("Date")}<input required type="date" value={slot.date} onChange={e=>update({date:e.target.value})}/></label><label>{tr("Time")}<input required type="time" value={slot.time} onChange={e=>update({time:e.target.value})}/></label></div>
 <label>{tr("Time zone")}<input required maxLength={80} value={slot.timeZone} onChange={e=>update({timeZone:e.target.value})}/></label>
 <label>{tr("Duration (minutes)")}<select value={slot.durationMinutes} onChange={e=>update({durationMinutes:Number(e.target.value)})}>{[15,30,45,60,90,120,180,240].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
 <button disabled={busy||!slot.appointmentId}>{tr("Check availability")}</button>
 {checked&&<div className="result" aria-live="polite"><p className={checked.available?'':'error'}>{checked.available?tr("Your primary calendar is free in this slot."):tr("You have a calendar conflict. Choose another time.")}</p>{checked.available&&<button type="button" disabled={busy} onClick={()=>{if(confirm(tr("Add this event to your Google Calendar? This will not book or confirm with a provider.")))void run(async()=>{await api('calendar/event','POST',slot);setChecked(null);update({appointmentId:'',date:'',time:''});await refresh();setNotice('Calendar event added. No provider was contacted.');});}}>{tr("Confirm and add to Calendar")}</button>}</div>}
 </form>
 </>}
 {state&&state.events.length>0&&<section className="card result"><h2>{tr("Calendar events added")}</h2>{state.events.map(e=><div className="entry" key={e.appointmentId}><div><strong>{appointments.find(a=>a.id===e.appointmentId)?.title||tr("Saved calendar event")}</strong><p className="muted">{new Date(e.startsAt).toLocaleString(locale)}</p></div>{e.eventUrl&&<a href={e.eventUrl} target="_blank" rel="noreferrer" className="summary-link">{tr("Open in Google Calendar")}</a>}</div>)}<p className="muted small">{tr("Manage or remove events in Google Calendar itself.")}</p></section>}
 </main>;
}
