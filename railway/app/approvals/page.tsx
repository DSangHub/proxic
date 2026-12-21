'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api,ApiError} from '../../lib/client-session';
type Approval={id:string;merchantName:string;amountCents:number;currency:string;status:string;expiresAt:string};
type Bill={id:string;merchantName:string;amountCents:number;currency:string};
type Policy={id:string;name:string;merchantName:string;mode:string};
const formatMoney=(amount:number,currency:string)=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(amount/100);
export default function Approvals(){
 const [session,setSession]=useState<'loading'|'signed-in'|'signed-out'>('loading');
 const [approvals,setApprovals]=useState<Approval[]>([]);const [bills,setBills]=useState<Bill[]>([]);const [policies,setPolicies]=useState<Policy[]>([]);
 const [notice,setNotice]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const [merchant,setMerchant]=useState('');const [amount,setAmount]=useState('');const [policyMerchant,setPolicyMerchant]=useState('');const [mode,setMode]=useState('ALWAYS_ASK');
 useEffect(()=>{void refresh().then(()=>setSession('signed-in')).catch(e=>{setSession('signed-out');if(!(e instanceof ApiError&&e.status===401))setError(e.message);});},[]);
 async function refresh(){
   const [a,b,p]=await Promise.all([api<Approval[]>('approvals'),api<Bill[]>('bills'),api<Policy[]>('payment-policies')]);
   setApprovals(a);setBills(b);setPolicies(p);
 }
 async function run(action:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await action();}catch(e){if(e instanceof ApiError&&e.status===401){setSession('signed-out');setApprovals([]);setBills([]);setPolicies([]);}setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 async function signOut(){await api('session','DELETE');setSession('signed-out');setApprovals([]);setBills([]);setPolicies([]);setNotice('Signed out.');}
 return <main><h1>Approvals</h1><p className="muted">No sensitive action executes directly from AI output. Approving a payment proposal does not pay a bill.</p>
 {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {session==='loading'?<div className="card">Checking secure access…</div>:session==='signed-out'?<section className="card"><h2>Sign in to view your approvals</h2><p>Use your Proxic account to record bills and manage payment approvals.</p><Link href="/dashboard" className="home-cta">Sign in or create an account</Link></section>:
 <><p><Link href="/dashboard" className="landing-secondary">Your dashboard</Link> <button onClick={()=>void run(signOut)} disabled={busy}>Sign out</button> <button onClick={()=>void run(()=>refresh())} disabled={busy}>Refresh</button></p>
 <div className="grid">
 <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{await api('payment-policies','POST',{name:policyMerchant,merchantName:policyMerchant,mode});setPolicyMerchant('');await refresh();setNotice('Payment policy saved.');});}}><h2>Create payment policy</h2><label>Merchant<input required value={policyMerchant} onChange={e=>setPolicyMerchant(e.target.value)} maxLength={100}/></label><label>Policy mode<select value={mode} onChange={e=>setMode(e.target.value)}><option value="ALWAYS_ASK">Always ask</option><option value="NOTIFY_ONLY">Notify only</option><option value="BLOCKED">Block</option><option value="AUTO_APPROVE_ELIGIBLE">Eligible for future autopay (no execution)</option></select></label><button disabled={busy}>Save policy</button>{policies.map(p=><p key={p.id}>{p.name}: {p.mode.replaceAll('_',' ').toLowerCase()}</p>)}</form>
 <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{const cents=Math.round(Number(amount)*100);await api('bills','POST',{merchantName:merchant,amountCents:cents,currency:'USD'});setMerchant('');setAmount('');await refresh();setNotice('Bill recorded. No payment was made.');});}}><h2>Record a bill</h2><label>Merchant<input required value={merchant} onChange={e=>setMerchant(e.target.value)} maxLength={160}/></label><label>Amount (USD)<input required type="number" min="0.01" step="0.01" max="21474836" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button disabled={busy}>Record bill</button></form>
 </div><section className="card result"><h2>Your bills</h2>{bills.length===0?<p className="muted">No bills recorded.</p>:bills.map(b=><div className="entry" key={b.id}><span>{b.merchantName} · {formatMoney(b.amountCents,b.currency)}</span><button disabled={busy} onClick={()=>void run(async()=>{const r=await api<{decision:{decision:string}}>('bills/'+b.id+'/evaluate-policy','POST');await refresh();setNotice('Decision: '+r.decision.decision.replaceAll('_',' ').toLowerCase());})}>Evaluate policy</button></div>)}</section>
 <section className="card result"><h2>Your payment approvals</h2>{approvals.length===0?<p className="muted">No payment approvals yet.</p>:approvals.map(a=><div className="entry" key={a.id}><div><b>{a.merchantName} · {formatMoney(a.amountCents,a.currency)}</b><p>{a.status} · expires {new Date(a.expiresAt).toLocaleString()}</p></div>{a.status==='PENDING'&&<div className="actions">{(['approve','reject','cancel'] as const).map(action=><button key={action} disabled={busy} onClick={()=>void run(async()=>{if(action==='approve'&&!window.confirm('Approve this proposal? No payment will be sent.'))return;await api('approvals/'+a.id+'/'+action,'POST');await refresh();setNotice('Approval updated. No payment was sent.');})}>{action[0].toUpperCase()+action.slice(1)}</button>)}</div>}</div>)}</section></>}
 </main>;
}
