import { z } from 'zod';
const title=z.string().trim().min(1).max(160);
const notes=z.string().trim().max(2000);
const date=z.iso.date().nullable().optional();
const time=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/);
export const profileInput=z.object({displayName:z.string().trim().max(80)}).strict();
export const taskInput=z.object({title,notes:notes.optional(),dueDate:date,priority:z.enum(['low','normal','high']).optional(),status:z.enum(['pending','in_progress','completed']).optional()}).strict();
export const appointmentInput=z.object({title,provider:z.string().trim().max(160).optional(),preferredDate:date,preferredTime:time.optional(),timeZone:z.string().trim().max(100).optional(),notes:notes.optional(),status:z.enum(['requested','confirmed','cancelled']).optional()}).strict();
export function dateValue(value:string|null|undefined) {return value===undefined?undefined:value===null?null:new Date(value+'T00:00:00.000Z');}
