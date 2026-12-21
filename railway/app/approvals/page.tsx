'use client';
import {useEffect,useState} from 'react';
type Config={authConfigured:boolean;firebaseWebApiKey:string|null};
type Approval={id:string;merchantName:string;amountCents:number;currency:string;status:string;expiresAt:string};
type Bill={id:string;merchantName:string;amountCents:number;currency:string};
type Policy={id:string;name:string;merchantName:string;mode:string};
const formatMoney=(amount:number,currency:string)=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(amount/100);
export default function Approvals(){
 const [config,setConfig]=useState<Config|null>(null);
 const [token,setToken]=useState('');
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');
 const [approvals,setApprovals]=useState<Approval[]>([]);const [bills,setBills]=useState<Bill[]>([]);const [policies,setPolicies]=useState<Policy[]>([]);
 const [notice,setNotice]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const [merchant,setMerchant]=useState('');const [amount,setAmount]=useState('');const [policyMerchant,setPolicyMerchant]=useState('');const [mode,setMode]=useState('ALWAYS_ASK');
 useEffect(()=>{fetch('/api/public-config',{cache:'no-store'}).then(r=>r.json()).then(setConfig).catch(()=>setError('Unable to check sign-in availability'));},[]);
 async function api<T>(path:string,method='GET',data?:unknown,credential=token):Promise<T>{
   const r=await fetch('/api/'+path,{method,headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),cache:'no-store'});
   const result=await r.json().catch(()=>null);
   if(!r.ok)throw new Error(result?.error??'Request failed');return result;
 }
 async function refresh(credential=token){
   const [a,b,p]=await Promise.all([api<Approval[]>('approvals','GET',undefined,credential),api<Bill[]>('bills','GET',undefined,credential),api<Policy[]>('payment-policies','GET',undefined,credential)]);
   setApprovals(a);setBills(b);setPolicies(p);
 }
 async function run(action:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await action();}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 async function signIn(){
   if(!config?.firebaseWebApiKey)return;
   const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(config.firebaseWebApiKey),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
   setPassword('');const response=await r.json();
   if(!r.ok||typeof response.idToken!=='string')throw new Error('Sign in failed. Check your account credentials.');
   await refresh(response.idToken);setToken(response.idToken);
 }
 function signOut(){setToken('');setPassword('');setApprovals([]);setBills([]);setPolicies([]);setNotice('');setError('');}
 return <main><h1>Approvals</h1><p className="muted">No sensitive action executes directly from AI output. Approving a payment proposal does not pay a bill.</p>
 {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {!config?<div className="card">Checking secure access…</div>:!config.authConfigured||!config.firebaseWebApiKey?<div className="card"><h2>Secure account access is pending</h2><p>Payment policies and approvals require a configured Firebase account. You can still try the proxy proposal tool.</p></div>:!token?<form className="card" onSubmit={e=>{e.preventDefault();void run(signIn);}}><h2>Sign in to view your approvals</h2><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/></label><button disabled={busy}>Sign in</button></form>:
 <><p><button onClick={signOut} disabled={busy}>Sign out</button> <button onClick={()=>void run(()=>refresh())} disabled={busy}>Refresh</button></p>
 <div className="grid">
 <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{await api('payment-policies','POST',{name:policyMerchant,merchantName:policyMerchant,mode});setPolicyMerchant('');await refresh();setNotice('Payment policy saved.');});}}><h2>Create payment policy</h2><label>Merchant<input required value={policyMerchant} onChange={e=>setPolicyMerchant(e.target.value)} maxLength={100}/></label><label>Policy mode<select value={mode} onChange={e=>setMode(e.target.value)}><option value="ALWAYS_ASK">Always ask</option><option value="NOTIFY_ONLY">Notify only</option><option value="BLOCKED">Block</option><option value="AUTO_APPROVE_ELIGIBLE">Eligible for future autopay (no execution)</option></select></label><button disabled={busy}>Save policy</button>{policies.map(p=><p key={p.id}>{p.name}: {p.mode.replaceAll('_',' ').toLowerCase()}</p>)}</form>
 <form className="card" onSubmit={e=>{e.preventDefault();void run(async()=>{const cents=Math.round(Number(amount)*100);await api('bills','POST',{merchantName:merchant,amountCents:cents,currency:'USD'});setMerchant('');setAmount('');await refresh();setNotice('Bill recorded. No payment was made.');});}}><h2>Record a bill</h2><label>Merchant<input required value={merchant} onChange={e=>setMerchant(e.target.value)} maxLength={160}/></label><label>Amount (USD)<input required type="number" min="0.01" step="0.01" max="21474836" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button disabled={busy}>Record bill</button></form>
 </div><section className="card result"><h2>Your bills</h2>{bills.length===0?<p className="muted">No bills recorded.</p>:bills.map(b=><div className="entry" key={b.id}><span>{b.merchantName} · {formatMoney(b.amountCents,b.currency)}</span><button disabled={busy} onClick={()=>void run(async()=>{const r=await api<{decision:{decision:string}}>('bills/'+b.id+'/evaluate-policy','POST');await refresh();setNotice('Decision: '+r.decision.decision.replaceAll('_',' ').toLowerCase());})}>Evaluate policy</button></div>)}</section>
 <section className="card result"><h2>Your payment approvals</h2>{approvals.length===0?<p className="muted">No payment approvals yet.</p>:approvals.map(a=><div className="entry" key={a.id}><div><b>{a.merchantName} · {formatMoney(a.amountCents,a.currency)}</b><p>{a.status} · expires {new Date(a.expiresAt).toLocaleString()}</p></div>{a.status==='PENDING'&&<div className="actions">{(['approve','reject','cancel'] as const).map(action=><button key={action} disabled={busy} onClick={()=>void run(async()=>{if(action==='approve'&&!window.confirm('Approve this proposal? No payment will be sent.'))return;await api('approvals/'+a.id+'/'+action,'POST');await refresh();setNotice('Approval updated. No payment was sent.');})}>{action[0].toUpperCase()+action.slice(1)}</button>)}</div>}</div>)}</section></>}
 </main>;
}
