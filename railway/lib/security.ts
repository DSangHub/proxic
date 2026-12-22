import type {ProxyType} from './proxy-types';
export function riskFor(proxy:ProxyType,message:string):0|1|2|3|4 {
  const text=message.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  if(/pay|purchase|transfer|bank|card|pagar|\bpago|comprar|compra|transferir|transferencia|banco|tarjeta/.test(text)) return 4;
  if(proxy==='appointment' && /cancel|book|schedule|reschedule|agendar|programar|reservar|reprogramar|concertar/.test(text)) return 3;
  if(proxy==='task') return 1;
  return 2;
}
export function approvalRequired(risk:number){return risk>=3;}
