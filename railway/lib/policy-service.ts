import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { evaluatePolicy } from './policy-engine';
import { billSnapshotHash, hashToken, newApprovalToken, newIdempotencyKey } from './snapshot';
import { HttpError } from './http';

export async function audit(tx: Prisma.TransactionClient, input: {userId:string; action:string; resource:string; metadata?: Prisma.InputJsonValue}) {
  await tx.auditEvent.create({data:{actor:input.userId, action:input.action, resource:input.resource, metadata:input.metadata ?? {}}});
}

const safeApproval = {approvalTokenHash:true, idempotencyKey:true} as const;
export {safeApproval};
const serializable = {isolationLevel:Prisma.TransactionIsolationLevel.Serializable} as const;

export async function evaluateBill(userId: string, billId: string) {
  return prisma.$transaction(async tx => {
    const bill = await tx.bill.findFirst({where:{id:billId,userId}});
    if(!bill) throw new HttpError(404,'Bill not found');
    const merchantConditions: Prisma.PaymentPolicyWhereInput[] = [{merchantName:{equals:bill.merchantName,mode:'insensitive'}}];
    if(bill.merchantFingerprint) merchantConditions.unshift({merchantFingerprint:bill.merchantFingerprint});
    const policy = await tx.paymentPolicy.findFirst({where:{userId,active:true,OR:merchantConditions},orderBy:[{updatedAt:'desc'},{id:'desc'}]});
    const bank = policy?.allowedBankConnectionId ? await tx.bankConnection.findFirst({where:{id:policy.allowedBankConnectionId,userId}}) : null;
    const prior = await tx.approval.count({where:{userId,merchantName:bill.merchantName,status:'CONSUMED'}});
    const result = evaluatePolicy({bill,policy,bank,isFirstPayment:prior===0});
    const hash = billSnapshotHash(bill);
    const decision = await tx.paymentDecision.create({data:{
      userId,billId,policyId:policy?.id,decision:result.decision,riskLevel:result.riskLevel,reasons:result.reasons,
      amountCents:bill.amountCents,currency:bill.currency,merchantName:bill.merchantName,accountLast4:bill.accountLast4,
      bankConnectionId:bank?.id,policySnapshot:policy?{id:policy.id,name:policy.name,mode:policy.mode,version:policy.version,maximumAmountCents:policy.maximumAmountCents,currency:policy.currency}:undefined,billSnapshotHash:hash
    }});
    let approval = null;
    let approvalToken: string | undefined;
    if(result.decision==='APPROVAL_REQUIRED') {
      approvalToken = newApprovalToken();
      const ttlRaw = Number(process.env.APPROVAL_TTL_MINUTES ?? 30);
      const ttl = Number.isFinite(ttlRaw) && ttlRaw > 0 && ttlRaw <= 1440 ? ttlRaw : 30;
      approval = await tx.approval.create({data:{userId,billId,paymentDecisionId:decision.id,approvalTokenHash:hashToken(approvalToken),billSnapshotHash:hash,amountCents:bill.amountCents,currency:bill.currency,merchantName:bill.merchantName,accountLast4:bill.accountLast4,bankConnectionId:bank?.id,idempotencyKey:newIdempotencyKey(),expiresAt:new Date(Date.now()+ttl*60000)},omit:safeApproval});
      await audit(tx,{userId,action:'APPROVAL_CREATED',resource:approval.id,metadata:{billId,decisionId:decision.id}});
    }
    await audit(tx,{userId,action:'PAYMENT_POLICY_EVALUATED',resource:billId,metadata:{decision:result.decision,riskLevel:result.riskLevel}});
    return {decision,approval,approvalToken};
  },serializable);
}

export async function approve(userId:string,id:string) {
  const outcome = await prisma.$transaction(async tx => {
    const a=await tx.approval.findFirst({where:{id,userId},include:{decision:true},omit:safeApproval});
    if(!a) throw new HttpError(404,'Approval not found');
    if(a.status==='APPROVED') return {approval:a};
    if(a.status!=='PENDING') throw new HttpError(409,'Unsupported approval state','INVALID_STATE');
    if(a.expiresAt<=new Date()) {
      await tx.approval.update({where:{id},data:{status:'EXPIRED'}});
      await audit(tx,{userId,action:'APPROVAL_EXPIRED',resource:id});
      return {error:'APPROVAL_EXPIRED'};
    }
    const bill=await tx.bill.findFirst({where:{id:a.billId,userId}});
    if(!bill || billSnapshotHash(bill)!==a.billSnapshotHash) {
      await tx.approval.update({where:{id},data:{status:'CANCELLED',cancelledAt:new Date()}});
      await audit(tx,{userId,action:'APPROVAL_INVALIDATED_BILL_CHANGED',resource:id});
      return {error:'BILL_CHANGED'};
    }
    const snapshot = a.decision.policySnapshot as {id?:string;version?:number}|null;
    const policy = snapshot?.id ? await tx.paymentPolicy.findFirst({where:{id:snapshot.id,userId,active:true}}):null;
    if(!policy || policy.version!==snapshot?.version) {
      await tx.approval.update({where:{id},data:{status:'CANCELLED',cancelledAt:new Date()}});
      await audit(tx,{userId,action:'APPROVAL_INVALIDATED_POLICY_CHANGED',resource:id});
      return {error:'POLICY_CHANGED'};
    }
    if(a.bankConnectionId && !await tx.bankConnection.findFirst({where:{id:a.bankConnectionId,userId,status:'ACTIVE'}})) {
      throw new HttpError(409,'Bank connection inactive','BANK_CONNECTION_INACTIVE');
    }
    const changed=await tx.approval.updateMany({where:{id,userId,status:'PENDING'},data:{status:'APPROVED',approvedAt:new Date()}});
    if(changed.count!==1) throw new HttpError(409,'Approval state changed');
    await audit(tx,{userId,action:'APPROVAL_APPROVED',resource:id,metadata:{billId:a.billId,decisionId:a.paymentDecisionId}});
    return {approval:await tx.approval.findUniqueOrThrow({where:{id},omit:safeApproval})};
  },serializable);
  if(outcome.error) throw new HttpError(409,outcome.error==='APPROVAL_EXPIRED'?'Approval expired':'Bill or policy changed; evaluate again',outcome.error);
  return outcome.approval;
}

export async function setApprovalState(userId:string,id:string,target:'REJECTED'|'CANCELLED') {
  return prisma.$transaction(async tx=>{
    const data=target==='REJECTED'?{status:target,rejectedAt:new Date()}:{status:target,cancelledAt:new Date()};
    const r=await tx.approval.updateMany({where:{id,userId,status:'PENDING'},data});
    if(r.count!==1) throw new HttpError(404,'Pending approval not found');
    await audit(tx,{userId,action:`APPROVAL_${target}`,resource:id});
    return tx.approval.findUniqueOrThrow({where:{id},omit:safeApproval});
  },serializable);
}
