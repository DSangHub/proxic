import type {ProxyType} from './proxy-types';
export function route(message:string):ProxyType {
  const m=message.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  if(/bill|invoice|electric|utility|pay|factur|recibo|pagar|\bpago|electricidad/.test(m)) return 'bill';
  if(/doctor|dentist|appointment|schedule|calendar|\bcitas?\b|medico|agenda|calendario/.test(m)) return 'appointment';
  return 'task';
}
