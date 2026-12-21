import {describe,it,expect} from 'vitest';
import {choreOutput,choreInput} from '../lib/ai-chore';
import {slotFor,scheduleInput} from '../lib/calendar';
describe('AI and Calendar guardrails',()=>{
 it('rejects invented action types and owner injection',()=>{
   expect(choreOutput.safeParse({kind:'pay',title:'Pay',notes:'',date:null,time:null,provider:'',priority:'normal'}).success).toBe(false);
   expect(choreInput.safeParse({message:'test',localDate:'2026-12-21',timeZone:'UTC',userId:'other'}).success).toBe(false);
 });
 it('validates structured draft',()=>{
  expect(choreOutput.safeParse({kind:'task',title:'Renew registration',notes:'',date:'2027-01-02',time:null,provider:'',priority:'normal'}).success).toBe(true);
 });
 it('handles time zones and rejects daylight saving gaps or ambiguities',()=>{
  expect(slotFor({date:'2030-01-15',time:'09:30',timeZone:'America/Los_Angeles',durationMinutes:30}).start.toISOString()).toBe('2030-01-15T17:30:00.000Z');
  expect(()=>slotFor({date:'2030-03-10',time:'02:30',timeZone:'America/Los_Angeles',durationMinutes:30})).toThrow();
  expect(()=>slotFor({date:'2030-11-03',time:'01:30',timeZone:'America/Los_Angeles',durationMinutes:30})).toThrow();
 });
 it('validates schedule inputs',()=>{
  expect(scheduleInput.safeParse({appointmentId:'123',date:'2027-01-01',time:'09:00',timeZone:'UTC',durationMinutes:30}).success).toBe(false);
 });
});
