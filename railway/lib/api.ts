import type {ProposedAction} from './proxy-types';
export async function submitProxyRequest(message:string):Promise<ProposedAction>{
  const r=await fetch('/api/proxy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message})});
  if(!r.ok) { const body=await r.json().catch(()=>({})); throw new Error(body.error ?? 'Proxy API request failed'); }
  return r.json();
}
