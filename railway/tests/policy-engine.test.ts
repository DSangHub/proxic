import {describe,it,expect} from 'vitest';
import {evaluatePolicy} from '../lib/policy-engine';
import {billSnapshotHash} from '../lib/snapshot';
import {route} from '../lib/router';
import {propose} from '../lib/propose';
import type {BillView,PolicyView} from '../lib/types';
const bill:BillView={id:'b',userId:'u',merchantName:'Utility',merchantFingerprint:'utility',amountCents:15000,currency:'USD',dueDate:new Date(),accountLast4:'4821',status:'READY',updatedAt:new Date()};
const policy:PolicyView={id:'p',userId:'u',name:'Utility',merchantName:'Utility',merchantFingerprint:'utility',accountLast4:'4821',mode:'ALWAYS_ASK',maximumAmountCents:25000,minimumAmountCents:0,currency:'USD',allowedBankConnectionId:'bank',typicalAmountCents:15000,variancePercent:30,requireApprovalAboveCents:null,requireApprovalForFirstPayment:true,active:true,version:1};
const bank={id:'bank',userId:'u',status:'ACTIVE'};
describe('policy engine',()=>{
 it('requires approval',()=>expect(evaluatePolicy({bill,policy,bank,isFirstPayment:false}).decision).toBe('APPROVAL_REQUIRED'));
 it('blocks high amount',()=>expect(evaluatePolicy({bill:{...bill,amountCents:99900},policy,bank,isFirstPayment:false}).decision).toBe('BLOCKED'));
 it('never auto approves missing policy',()=>expect(evaluatePolicy({bill,policy:null,bank:null,isFirstPayment:true}).decision).toBe('MANUAL_REVIEW'));
 it('blocks duplicates',()=>expect(evaluatePolicy({bill:{...bill,status:'DUPLICATE'},policy,bank,isFirstPayment:false}).decision).toBe('BLOCKED'));
 it('blocks inactive bank',()=>expect(evaluatePolicy({bill,policy,bank:{...bank,status:'INACTIVE'},isFirstPayment:false}).decision).toBe('BLOCKED'));
 it('requires consent on first payment',()=>expect(evaluatePolicy({bill,policy:{...policy,mode:'AUTO_APPROVE_ELIGIBLE'},bank,isFirstPayment:true}).decision).toBe('APPROVAL_REQUIRED'));
 it('eligible does not mean executed',()=>expect(evaluatePolicy({bill,policy:{...policy,mode:'AUTO_APPROVE_ELIGIBLE'},bank,isFirstPayment:false}).decision).toBe('ELIGIBLE_FOR_FUTURE_AUTOPAY'));
 it('detects bill changes',()=>expect(billSnapshotHash({...bill,amountCents:15500})).not.toBe(billSnapshotHash(bill)));
});
describe('proxy routing',()=>{
 it('gates bill payments',()=>expect(propose(route('Pay electric bill'),'Pay electric bill')).toMatchObject({proxy:'bill',riskLevel:4,requiresApproval:true,status:'awaiting_approval'}));
 it('gates appointments',()=>expect(propose(route('Schedule a dentist appointment'),'Schedule a dentist appointment')).toMatchObject({proxy:'appointment',riskLevel:3,requiresApproval:true}));
 it('proposes routine tasks',()=>expect(propose(route('Remind me to renew registration'),'Remind me to renew registration')).toMatchObject({proxy:'task',requiresApproval:false,status:'proposed'}));
});
