'use client';
import {useLanguage} from "../language-provider";
import VoiceCommand from '../voice-command';
import {appendVoiceText} from '../../lib/voice';
import {useState} from 'react';
import {submitProxyRequest} from '../../lib/api';
import type {ProposedAction} from '../../lib/proxy-types';

export default function Proxies(){
 const {tr}=useLanguage();
 const [message,setMessage]=useState('');
 const [voiceActive,setVoiceActive]=useState(false);
 const [result,setResult]=useState<ProposedAction|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function go(){
   setBusy(true);setResult(null);setError('');
   try{setResult(await submitProxyRequest(message));}catch(e){setError(e instanceof Error?e.message:'Unable to submit');}finally{setBusy(false);}
 }
 return <main><h1>{tr("Assign a Proxy")}</h1><p className="muted">{tr("Delegate a bill, appointment or everyday administrative task. This preview proposes actions only; it does not execute them.")}</p><form className="card" onSubmit={e=>{e.preventDefault();if(voiceActive||busy)return;void go();}}>
  <label htmlFor="message">{tr("What would you like to delegate?")}</label>
  <textarea id="message" readOnly={voiceActive} value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} rows={5} placeholder={tr("Example: Remind me to renew my vehicle registration")}/>
  <VoiceCommand onTranscript={text=>setMessage(value=>appendVoiceText(value,text,2000))} onActiveChange={setVoiceActive} disabled={busy||message.length>=2000}/>
  <p className="muted small">{tr("Do not include account numbers, passwords or sensitive personal information.")}</p>
  <button disabled={busy||voiceActive||!message.trim()}>{busy?tr("Preparing…"):tr("Assign")}</button>
  {error&&<p role="alert" className="error">{tr(error)}</p>}
 </form>{result&&<section className="card result" aria-live="polite"><p className="eyebrow">{tr("Proposed action")}</p><h2>{tr(result.proxy[0].toUpperCase()+result.proxy.slice(1)+" Proxy")}</h2><p>{result.description}</p><dl><dt>{tr("Risk level")}</dt><dd>{result.riskLevel} / 4</dd><dt>{tr("Status")}</dt><dd>{result.requiresApproval?tr("Awaiting approval"):tr("Proposed")}</dd></dl><p className="muted">{result.requiresApproval?tr("Consent will be required before any future execution."):tr("No external action has been taken.")}</p></section>}</main>;
}
