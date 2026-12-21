import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { route } from '../../../lib/router';
import { propose } from '../../../lib/propose';
import { prisma } from '../../../lib/db';
import { authConfigured, phoneAuthEnabled, requireUser, createSession, sessionHeader, requireSameOriginMutation } from '../../../lib/auth';
import { profileInput, taskInput, appointmentInput, dateValue } from '../../../lib/workspace-input';
import { aiConfigured, choreInput, interpretChore } from '../../../lib/ai-chore';
import { calendarConfigured, beginCalendar, finishCalendar, disconnectCalendar, scheduleInput, availability, addCalendarEvent } from '../../../lib/calendar';
import { HttpError } from '../../../lib/http';
import { evaluateBill, approve, setApprovalState, safeApproval, audit } from '../../../lib/policy-service';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const policyInput=z.object({
  name:z.string().trim().min(1).max(100),merchantName:z.string().trim().min(1).max(160).nullable().optional(),
  merchantFingerprint:z.string().trim().min(1).max(128).nullable().optional(),accountLast4:z.string().regex(/^\d{4}$/).nullable().optional(),
  mode:z.enum(['NOTIFY_ONLY','ALWAYS_ASK','AUTO_APPROVE_ELIGIBLE','BLOCKED']),
  maximumAmountCents:z.number().int().positive().max(2147483647).nullable().optional(), minimumAmountCents:z.number().int().nonnegative().max(2147483647).nullable().optional(),
  currency:z.string().regex(/^[A-Z]{3}$/).default('USD'),allowedBankConnectionId:z.string().uuid().nullable().optional(),
  typicalAmountCents:z.number().int().positive().max(2147483647).nullable().optional(),variancePercent:z.number().int().min(0).max(100).nullable().optional(),
  requireApprovalAboveCents:z.number().int().positive().max(2147483647).nullable().optional(),requireApprovalForFirstPayment:z.boolean().default(true),active:z.boolean().default(true)
});
const billInput=z.object({merchantName:z.string().trim().min(1).max(160),merchantFingerprint:z.string().trim().min(1).max(128).optional(),amountCents:z.number().int().positive().max(2147483647),currency:z.string().regex(/^[A-Z]{3}$/).default('USD'),dueDate:z.iso.datetime().optional(),accountLast4:z.string().regex(/^\d{4}$/).optional()});
async function body(req:Request) {
  if (!req.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new HttpError(415,'JSON required');
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400,'Request body required');
  const chunks:Uint8Array[]=[]; let size=0;
  try {while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();throw new HttpError(413,'Request too large');}chunks.push(value);}}
  finally {reader.releaseLock();}
  try {return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;}catch{throw new HttpError(400,'Invalid JSON');}
}
function validatePolicy(p:{merchantName?:string|null;merchantFingerprint?:string|null;minimumAmountCents?:number|null;maximumAmountCents?:number|null}) {
  if(!p.merchantName&&!p.merchantFingerprint) throw new HttpError(400,'A merchant name or fingerprint is required');
  if(p.minimumAmountCents!=null&&p.maximumAmountCents!=null&&p.minimumAmountCents>p.maximumAmountCents) throw new HttpError(400,'Minimum cannot exceed maximum');
}
type Context={params:Promise<{path:string[]}>};
async function handler(req:Request,ctx:Context):Promise<Response> {
  try {
    const path=(await ctx.params).path;
    const [group,id,action]=path;
    const method=req.method;
    if(path.length===1&&group==='health'&&method==='GET') {
      try{await prisma.$queryRaw`SELECT 1`;await Promise.all([prisma.accountProfile.findFirst({select:{uid:true}}),prisma.personalTask.findFirst({select:{id:true}}),prisma.appointmentRequest.findFirst({select:{id:true}})]);return json({ok:true,service:'proxic-railway',database:'connected',authConfigured:authConfigured(),paymentExecution:false,aiConfigured:aiConfigured(),calendarConfigured:calendarConfigured()});}
      catch{return json({ok:false,service:'proxic-railway',database:'unavailable',paymentExecution:false},503);}
    }
    if(path.length===1&&group==='public-config'&&method==='GET') return json({authConfigured:authConfigured(),firebaseWebApiKey:authConfigured()?process.env.FIREBASE_WEB_API_KEY??null:null,firebaseProjectId:process.env.FIREBASE_PROJECT_ID??null,firebaseAuthDomain:process.env.FIREBASE_AUTH_DOMAIN??null,firebaseAppId:process.env.FIREBASE_APP_ID??null,phoneAuthEnabled:phoneAuthEnabled(),aiConfigured:aiConfigured(),calendarConfigured:calendarConfigured()});
    if(path.length===1&&group==='proxy'&&method==='POST') {
      const {message}=z.object({message:z.string().trim().min(1).max(2000)}).parse(await body(req));
      return json(propose(route(message),message),201);
    }
    if(group==='session'&&path.length===1) {
      if(method==='POST')return Response.json({ok:true},{headers:{...headers,'set-cookie':sessionHeader(await createSession(req))}});
      if(method==='DELETE'){requireSameOriginMutation(req);return Response.json({ok:true},{headers:{...headers,'set-cookie':sessionHeader('',0)}});}
    }
    if(!['payment-policies','bills','approvals','me','tasks','appointments','ai','calendar'].includes(group)||path.length>3) throw new HttpError(404,'Route not found');
    const {uid,email,emailVerified,phoneNumber}=await requireUser(req);
    if(group==='ai'&&id==='interpret'&&!action&&method==='POST'){
      return json(await interpretChore(uid,choreInput.parse(await body(req))));
    }
    if(group==='calendar'&&!action){
      if(!id&&method==='GET'){
        const connection=await prisma.calendarConnection.findUnique({where:{userId:uid},select:{createdAt:true}});
        const events=await prisma.calendarEventLink.findMany({where:{userId:uid},orderBy:{createdAt:'desc'},take:500});
        return json({configured:calendarConfigured(),connected:Boolean(connection),events});
      }
      if(id==='connect'&&method==='POST')return json({url:await beginCalendar(uid)});
      if(id==='callback'&&method==='GET'){
        const q=new URL(req.url).searchParams;
        let result='error';try{if(q.get('code')&&q.get('state')){await finishCalendar(uid,q.get('state')!,q.get('code')!);result='connected';}}catch{ /* no OAuth credentials, state or details in the redirect */ }
        return new Response(null,{status:303,headers:{...headers,location:'https://proxic.app/calendar?connection='+result,'referrer-policy':'no-referrer'}});
      }
      if(id==='disconnect'&&method==='POST'){await disconnectCalendar(uid);return json({ok:true});}
      if(id==='availability'&&method==='POST')return json(await availability(uid,scheduleInput.parse(await body(req))));
      if(id==='event'&&method==='POST')return json(await addCalendarEvent(uid,scheduleInput.parse(await body(req))),201);
    }
    if(group==='me'&&path.length===1) {
      if(method==='GET'||method==='PATCH'){
        const update=method==='PATCH'?profileInput.parse(await body(req)):{};
        const profile=await prisma.accountProfile.upsert({where:{uid},create:{uid,...update},update});
        return json({...profile,email,emailVerified,phoneNumber});
      }
    }
    if(group==='tasks'&&!action){
      if(!id&&method==='GET')return json(await prisma.personalTask.findMany({where:{userId:uid},orderBy:{createdAt:'desc'},take:500}));
      if(!id&&method==='POST'){
        const input=taskInput.parse(await body(req));
        return json(await prisma.$transaction(async tx=>{
          await tx.accountProfile.upsert({where:{uid},create:{uid},update:{}});
          return tx.personalTask.create({data:{...input,dueDate:dateValue(input.dueDate),userId:uid}});
        }),201);
      }
      if(id&&method==='PATCH'){
        const input=taskInput.partial().parse(await body(req));
        const updated=await prisma.personalTask.updateManyAndReturn({where:{id,userId:uid},data:{...input,dueDate:dateValue(input.dueDate)}});
        if(!updated.length)throw new HttpError(404,'Task not found');return json(updated[0]);
      }
      if(id&&method==='DELETE'){
        if(!(await prisma.personalTask.deleteMany({where:{id,userId:uid}})).count)throw new HttpError(404,'Task not found');
        return new Response(null,{status:204,headers});
      }
    }
    if(group==='appointments'&&!action){
      if(!id&&method==='GET')return json(await prisma.appointmentRequest.findMany({where:{userId:uid},orderBy:{createdAt:'desc'},take:500}));
      if(!id&&method==='POST'){
        const input=appointmentInput.parse(await body(req));
        return json(await prisma.$transaction(async tx=>{
          await tx.accountProfile.upsert({where:{uid},create:{uid},update:{}});
          return tx.appointmentRequest.create({data:{...input,preferredDate:dateValue(input.preferredDate),userId:uid}});
        }),201);
      }
      if(id&&method==='PATCH'){
        const input=appointmentInput.partial().parse(await body(req));
        const updated=await prisma.appointmentRequest.updateManyAndReturn({where:{id,userId:uid},data:{...input,preferredDate:dateValue(input.preferredDate)}});
        if(!updated.length)throw new HttpError(404,'Appointment request not found');return json(updated[0]);
      }
      if(id&&method==='DELETE'){
        if(!(await prisma.appointmentRequest.deleteMany({where:{id,userId:uid}})).count)throw new HttpError(404,'Appointment request not found');
        return new Response(null,{status:204,headers});
      }
    }
    if(group==='payment-policies'&&!action) {
      if(method==='GET') {
        if(!id)return json(await prisma.paymentPolicy.findMany({where:{userId:uid},orderBy:{updatedAt:'desc'}}));
        const policy=await prisma.paymentPolicy.findFirst({where:{id,userId:uid}});
        if(!policy)throw new HttpError(404,'Policy not found');return json(policy);
      }
      if(method==='POST'&&!id){
        const input=policyInput.parse(await body(req));validatePolicy(input);
        return json(await prisma.$transaction(async tx=>{
          if(input.allowedBankConnectionId&&!await tx.bankConnection.findFirst({where:{id:input.allowedBankConnectionId,userId:uid}}))throw new HttpError(400,'Invalid bank connection');
          const p=await tx.paymentPolicy.create({data:{...input,userId:uid}});
          await audit(tx,{userId:uid,action:'POLICY_CREATED',resource:p.id});return p;
        }),201);
      }
      if(id&&method==='PATCH') {
        const input=policyInput.partial().parse(await body(req));
        return json(await prisma.$transaction(async tx=>{
          const existing=await tx.paymentPolicy.findFirst({where:{id,userId:uid}});
          if(!existing)throw new HttpError(404,'Policy not found');
          validatePolicy({...existing,...input});
          if(input.allowedBankConnectionId&&!await tx.bankConnection.findFirst({where:{id:input.allowedBankConnectionId,userId:uid}}))throw new HttpError(400,'Invalid bank connection');
          const p=await tx.paymentPolicy.update({where:{id,userId:uid},data:{...input,version:{increment:1}}});
          await audit(tx,{userId:uid,action:'POLICY_UPDATED',resource:id});return p;
        },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
      }
      if(id&&method==='DELETE') {
        await prisma.$transaction(async tx=>{
          const r=await tx.paymentPolicy.deleteMany({where:{id,userId:uid}});
          if(!r.count)throw new HttpError(404,'Policy not found');
          await audit(tx,{userId:uid,action:'POLICY_DELETED',resource:id});
        });return new Response(null,{status:204,headers});
      }
    }
    if(group==='bills'){
      if(!id&&method==='GET')return json(await prisma.bill.findMany({where:{userId:uid},orderBy:{createdAt:'desc'}}));
      if(!id&&method==='POST'){
        const input=billInput.parse(await body(req));
        return json(await prisma.$transaction(async tx=>{
          const bill=await tx.bill.create({data:{...input,dueDate:input.dueDate?new Date(input.dueDate):undefined,userId:uid}});
          await audit(tx,{userId:uid,action:'BILL_RECORDED',resource:bill.id});return bill;
        }),201);
      }
      if(id&&action==='evaluate-policy'&&method==='POST')return json(await evaluateBill(uid,id),201);
    }
    if(group==='approvals'){
      if(method==='GET'&&!action) {
        if(!id)return json(await prisma.approval.findMany({where:{userId:uid},omit:safeApproval,orderBy:{createdAt:'desc'}}));
        const approval=await prisma.approval.findFirst({where:{id,userId:uid},omit:safeApproval});
        if(!approval)throw new HttpError(404,'Approval not found');return json(approval);
      }
      if(method==='POST'&&id){
        if(action==='approve')return json(await approve(uid,id));
        if(action==='reject')return json(await setApprovalState(uid,id,'REJECTED'));
        if(action==='cancel')return json(await setApprovalState(uid,id,'CANCELLED'));
      }
    }
    throw new HttpError(405,'Method not allowed');
  } catch(e) {
    if(e instanceof HttpError)return json({error:e.message,code:e.code},e.status);
    if(e instanceof z.ZodError)return json({error:'Invalid request',issues:e.issues.map(i=>({path:i.path,message:i.message}))},400);
    if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Concurrent update; please retry'},409);
    console.error('Proxic API error:',e instanceof Error?e.name:'Unknown');
    return json({error:'Internal server error'},500);
  }
}
export {handler as GET,handler as POST,handler as PATCH,handler as DELETE};
