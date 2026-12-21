'use client';
import {useState} from 'react';
import {submitProxyRequest} from '../../lib/api';
import type {ProposedAction} from '../../lib/proxy-types';

export default function Proxies(){
 const [message,setMessage]=useState('');
 const [result,setResult]=useState<ProposedAction|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function go(){
   setBusy(true);setResult(null);setError('');
   try{setResult(await submitProxyRequest(message));}catch(e){setError(e instanceof Error?e.message:'Unable to submit');}finally{setBusy(false);}
 }
 return <main><h1>Assign a Proxy</h1><p className="muted">Delegate a bill, appointment or everyday administrative task. This preview proposes actions only; it does not execute them.</p><form className="card" onSubmit={e=>{e.preventDefault();void go();}}>
  <label htmlFor="message">What would you like to delegate?</label>
  <textarea id="message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} rows={5} placeholder="Example: Remind me to renew my vehicle registration"/>
  <p className="muted small">Do not include account numbers, passwords or sensitive personal information.</p>
  <button disabled={busy||!message.trim()}>{busy?'Preparing…':'Assign'}</button>
  {error&&<p role="alert" className="error">{error}</p>}
 </form>{result&&<section className="card result" aria-live="polite"><p className="eyebrow">Proposed action</p><h2>{result.proxy[0].toUpperCase()+result.proxy.slice(1)} Proxy</h2><p>{result.description}</p><dl><dt>Risk level</dt><dd>{result.riskLevel} / 4</dd><dt>Status</dt><dd>{result.requiresApproval?'Awaiting approval':'Proposed'}</dd></dl><p className="muted">{result.requiresApproval?'Consent will be required before any future execution.':'No external action has been taken.'}</p></section>}</main>;
}
