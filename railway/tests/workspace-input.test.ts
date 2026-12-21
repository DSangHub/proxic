import {describe,it,expect} from 'vitest';
import {taskInput,appointmentInput,profileInput,dateValue} from '../lib/workspace-input';
import {requireSameOriginMutation,sessionHeader} from '../lib/auth';

describe('workspace validation',()=>{
 it('requires meaningful task title and rejects owner overrides',()=>{
  expect(taskInput.safeParse({title:'  '}).success).toBe(false);
  expect(taskInput.safeParse({title:'Renew registration',userId:'another-user'}).success).toBe(false);
  expect(taskInput.safeParse({title:'Renew registration',dueDate:'2026-02-30'}).success).toBe(false);
  expect(taskInput.safeParse({title:'Renew registration',status:'completed',priority:'high',dueDate:'2026-12-31'}).success).toBe(true);
 });
 it('validates appointment dates and times',()=>{
  expect(appointmentInput.safeParse({title:'Dentist',preferredTime:'25:00'}).success).toBe(false);
  expect(appointmentInput.safeParse({title:'Dentist',status:'booked'}).success).toBe(false);
  expect(appointmentInput.safeParse({title:'Dentist',preferredDate:'2027-01-01',preferredTime:'09:30'}).success).toBe(true);
  expect(dateValue('2027-01-01')?.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  expect(dateValue(null)).toBeNull();
 });
 it('only permits display name profile changes',()=>{expect(profileInput.safeParse({displayName:'Dan',email:'other@example.com'}).success).toBe(false);});
 it('blocks cross-origin cookie mutation and sets http-only cookies',()=>{
   expect(()=>requireSameOriginMutation(new Request('https://proxic.app/api/session',{method:'POST'}))).toThrow();
   expect(()=>requireSameOriginMutation(new Request('https://proxic.app/api/session',{method:'POST',headers:{'x-proxic-request':'1','sec-fetch-site':'cross-site'}}))).toThrow();
   expect(()=>requireSameOriginMutation(new Request('https://proxic.app/api/session',{method:'POST',headers:{'x-proxic-request':'1','sec-fetch-site':'same-origin'}}))).not.toThrow();
   expect(sessionHeader('test')).toContain('HttpOnly; SameSite=Lax');
 });
});
