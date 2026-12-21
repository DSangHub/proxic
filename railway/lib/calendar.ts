import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {prisma} from './db';
import {HttpError} from './http';

export const CALLBACK='https://proxic.app/api/calendar/callback';
const SCOPES=['https://www.googleapis.com/auth/calendar.events.owned','https://www.googleapis.com/auth/calendar.events.freebusy'];
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const key=()=>Buffer.from(process.env.GOOGLE_CALENDAR_TOKEN_KEY??'','base64');
export function calendarConfigured(){return Boolean(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&key().length===32);}
function check(){if(!calendarConfigured())throw new HttpError(503,'Google Calendar credentials are not configured.');}
export function encryptToken(value:string,uid:string){
  check();const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key(),iv);cipher.setAAD(Buffer.from(uid));
  const enc=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
  return [iv,cipher.getAuthTag(),enc].map(b=>b.toString('base64url')).join('.');
}
export function decryptToken(value:string,uid:string){
  check();const [iv,tag,enc]=value.split('.').map(x=>Buffer.from(x,'base64url'));
  const cipher=createDecipheriv('aes-256-gcm',key(),iv);cipher.setAAD(Buffer.from(uid));cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(enc),cipher.final()]).toString('utf8');
}
async function oauth(params:Record<string,string>){
  check();
  let r:Response;
  try{r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...params,client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!}),signal:AbortSignal.timeout(15000),cache:'no-store'});}catch{throw new HttpError(502,'Unable to reach Google Calendar.');}
  if(!r.ok){throw new HttpError(409,'Google Calendar authorization is unavailable. Reconnect your calendar.');}
  return await r.json() as {access_token?:string;refresh_token?:string;scope?:string};
}
export async function beginCalendar(uid:string){
  check();
  if(await prisma.calendarConnection.findUnique({where:{userId:uid}}))throw new HttpError(409,'Disconnect your existing calendar before connecting another one.');
  const state=randomBytes(32).toString('base64url');const verifier=randomBytes(48).toString('base64url');
  const data={stateHash:hash(state),encryptedVerifier:encryptToken(verifier,uid),expiresAt:new Date(Date.now()+10*60*1000)};
  await prisma.calendarOAuthAttempt.upsert({where:{userId:uid},create:{userId:uid,...data},update:data});
  const params=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,redirect_uri:CALLBACK,response_type:'code',scope:SCOPES.join(' '),state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',access_type:'offline',prompt:'consent select_account'});
  return 'https://accounts.google.com/o/oauth2/v2/auth?'+params;
}
export async function finishCalendar(uid:string,state:string,code:string){
  check();
  const attempt=await prisma.calendarOAuthAttempt.findFirst({where:{userId:uid,stateHash:hash(state),expiresAt:{gt:new Date()}}});
  if(!attempt)throw new HttpError(400,'Invalid or expired calendar authorization.');
  if(!(await prisma.calendarOAuthAttempt.deleteMany({where:{userId:uid,stateHash:hash(state)}})).count)throw new HttpError(400,'Calendar authorization was already used.');
  const token=await oauth({grant_type:'authorization_code',code,redirect_uri:CALLBACK,code_verifier:decryptToken(attempt.encryptedVerifier,uid)});
  if(!token.refresh_token||!SCOPES.every(s=>token.scope?.split(' ').includes(s)))throw new HttpError(400,'All requested Calendar permissions are required.');
  const encryptedRefreshToken=encryptToken(token.refresh_token,uid);
  await prisma.calendarConnection.create({data:{userId:uid,encryptedRefreshToken}});
}
async function access(uid:string){
  check();const connection=await prisma.calendarConnection.findUnique({where:{userId:uid}});
  if(!connection)throw new HttpError(409,'Connect Google Calendar first.');
  let refresh:string;try{refresh=decryptToken(connection.encryptedRefreshToken,uid);}catch{throw new HttpError(409,'Calendar connection cannot be read. Disconnect and reconnect.');}
  const token=await oauth({grant_type:'refresh_token',refresh_token:refresh});
  if(!token.access_token)throw new HttpError(409,'Reconnect Google Calendar.');
  return token.access_token;
}
export async function disconnectCalendar(uid:string){
  const c=await prisma.calendarConnection.findUnique({where:{userId:uid}});
  if(c){
    let token:string|null=null;try{token=decryptToken(c.encryptedRefreshToken,uid);}catch{/* already unreadable */}
    if(token){
      try{const r=await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token}),signal:AbortSignal.timeout(10000)});if(!r.ok&&r.status!==400)throw new Error();}catch{throw new HttpError(502,'Could not revoke Google access. Try disconnecting again or revoke access from your Google Account.');}
    }
    await prisma.calendarConnection.deleteMany({where:{userId:uid,encryptedRefreshToken:c.encryptedRefreshToken}});
  }
  await prisma.calendarOAuthAttempt.deleteMany({where:{userId:uid}});
}
export const scheduleInput=z.object({appointmentId:z.string().uuid(),date:z.iso.date(),time:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),timeZone:z.string().trim().min(1).max(80),durationMinutes:z.number().int().min(15).max(240)}).strict();
// Convert a wall-clock time with explicit IANA zone, rejecting DST gaps/ambiguities.
export function slotFor(input:Pick<z.infer<typeof scheduleInput>,'date'|'time'|'timeZone'|'durationMinutes'>){
  const target=input.date+'T'+input.time;let format:Intl.DateTimeFormat;
  try{format=new Intl.DateTimeFormat('en-CA',{timeZone:input.timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});}catch{throw new HttpError(400,'Invalid time zone.');}
  const wall=new Date(target+':00Z').getTime();const matches:number[]=[];
  // Time zone offsets are 15-minute multiples in current IANA zones.
  for(let offset=-14*60;offset<=14*60;offset+=15){
    const ms=wall-offset*60000;
    const parts=Object.fromEntries(format.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
    if(parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute===target)matches.push(ms);
  }
  if(matches.length!==1)throw new HttpError(400,'That local time is ambiguous or unavailable due to time-zone changes. Choose another time.');
  const start=new Date(matches[0]),end=new Date(start.getTime()+input.durationMinutes*60000);
  if(start.getTime()<=Date.now())throw new HttpError(400,'Choose a future time.');
  return {start,end};
}
type Slot=ReturnType<typeof slotFor>;
async function google(token:string,path:string,init?:RequestInit){
  try{return await fetch('https://www.googleapis.com/calendar/v3'+path,{...init,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),cache:'no-store'});}catch{throw new HttpError(502,'Unable to reach Google Calendar.');}
}
async function free(token:string,slot:Slot){
  const r=await google(token,'/freeBusy',{method:'POST',body:JSON.stringify({timeMin:slot.start.toISOString(),timeMax:slot.end.toISOString(),items:[{id:'primary'}]})});
  if(!r.ok)throw new HttpError(502,'Unable to check availability. Reconnect Google Calendar if needed.');
  const x=(await r.json()).calendars?.primary;
  if(!x||x.errors?.length||!Array.isArray(x.busy))throw new HttpError(502,'Google did not return calendar availability.');
  return x.busy.length===0;
}
async function ownedAppointment(uid:string,id:string){
  const appointment=await prisma.appointmentRequest.findFirst({where:{id,userId:uid}});
  if(!appointment)throw new HttpError(404,'Appointment request not found.');
  if(appointment.status==='cancelled')throw new HttpError(409,'Cancelled requests cannot be added to Calendar.');
  return appointment;
}
export async function availability(uid:string,input:z.infer<typeof scheduleInput>){
  await ownedAppointment(uid,input.appointmentId);
  const slot=slotFor(input);return {available:await free(await access(uid),slot),startsAt:slot.start.toISOString(),endsAt:slot.end.toISOString()};
}
export async function addCalendarEvent(uid:string,input:z.infer<typeof scheduleInput>){
  const a=await ownedAppointment(uid,input.appointmentId);
  const existing=await prisma.calendarEventLink.findFirst({where:{appointmentId:a.id,userId:uid}});
  if(existing)return existing;
  const slot=slotFor(input);const token=await access(uid);
  const id='p'+hash(a.id).slice(0,48);
  // Retry safely if Google accepted a prior insert but the local link was not written.
  let r=await google(token,'/calendars/primary/events/'+id);
  if(r.status===404){
    if(!await free(token,slot))throw new HttpError(409,'This slot conflicts with an existing event. Choose another time.');
    r=await google(token,'/calendars/primary/events?sendUpdates=none',{method:'POST',body:JSON.stringify({id,summary:a.title,description:'Proxic appointment request. This calendar event does not book or confirm an appointment with a provider.',location:a.provider||undefined,start:{dateTime:slot.start.toISOString(),timeZone:input.timeZone},end:{dateTime:slot.end.toISOString(),timeZone:input.timeZone},extendedProperties:{private:{proxicAppointmentId:a.id}}})});
    if(r.status===409)r=await google(token,'/calendars/primary/events/'+id);
  }
  if(!r.ok)throw new HttpError(502,'Google Calendar could not add the event. Try again.');
  const event=await r.json();
  if(event.extendedProperties?.private?.proxicAppointmentId!==a.id||event.status==='cancelled')throw new HttpError(409,'Calendar event cannot be matched safely.');
  const start=new Date(event.start?.dateTime),end=new Date(event.end?.dateTime);
  if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime()))throw new HttpError(502,'Invalid calendar event response.');
  const eventUrl=typeof event.htmlLink==='string'&&event.htmlLink.startsWith('https://www.google.com/calendar/')?event.htmlLink:null;
  return await prisma.calendarEventLink.upsert({where:{appointmentId:a.id},create:{appointmentId:a.id,userId:uid,eventId:id,eventUrl,startsAt:start,endsAt:end},update:{}});
}
