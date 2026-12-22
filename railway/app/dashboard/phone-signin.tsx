'use client';
import {useLanguage} from "../language-provider";
import {useEffect,useRef,useState} from 'react';
import type {Auth,ConfirmationResult,RecaptchaVerifier} from 'firebase/auth';
import {api,type PublicConfig} from '../../lib/client-session';
import {normalizeUSPhone} from '../../lib/phone';

function safeError(error:unknown){
 const code=(error as {code?:string})?.code;
 const m:Record<string,string>={
  'auth/invalid-phone-number':'Enter a valid U.S. phone number, including area code.',
  'auth/too-many-requests':'Too many attempts. Please wait before requesting another text.',
  'auth/quota-exceeded':'The SMS service has reached its limit. Try later.',
  'auth/operation-not-allowed':'Phone sign-in is not yet enabled for this Firebase project.',
  'auth/billing-not-enabled':'SMS verification billing has not been enabled.',
  'auth/unauthorized-domain':'This domain is not approved for phone verification.',
  'auth/captcha-check-failed':'The security challenge failed. Please try again.',
  'auth/invalid-verification-code':'Incorrect code. Check your text and enter it again.',
  'auth/code-expired':'This code has expired. Request another text.',
  'auth/session-expired':'This code has expired. Request another text.',
  'auth/network-request-failed':'Network error. Check your connection and try again.',
 };
 return m[code??'']??(code?.startsWith('auth/')?'Phone verification could not be completed. Please try again.':error instanceof Error?error.message:'Unable to complete phone verification.');
}
export default function PhoneSignIn({config,onSignedIn,onBack}:{config:PublicConfig;onSignedIn:()=>Promise<void>;onBack:()=>void}){
 const {tr,language}=useLanguage();
 const [phone,setPhone]=useState(''),[consent,setConsent]=useState(false),[sentTo,setSentTo]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[cooldown,setCooldown]=useState(0);
 const authRef=useRef<Auth|null>(null),verifierRef=useRef<RecaptchaVerifier|null>(null),confirmationRef=useRef<ConfirmationResult|null>(null),captchaRef=useRef<HTMLDivElement|null>(null);
 const activeRef=useRef(true);
 useEffect(()=>{activeRef.current=true;return()=>{activeRef.current=false;verifierRef.current?.clear();verifierRef.current=null;confirmationRef.current=null;const auth=authRef.current;if(auth)void import('firebase/auth').then(sdk=>sdk.signOut(auth)).catch(()=>{});};},[]);
 useEffect(()=>{if(cooldown<=0)return;const id=window.setTimeout(()=>setCooldown(c=>Math.max(0,c-1)),1000);return()=>window.clearTimeout(id);},[cooldown]);
 async function init(){
  if(authRef.current){authRef.current.languageCode=language;return authRef.current;}
  if(!config.phoneAuthEnabled||!config.firebaseWebApiKey||!config.firebaseProjectId)throw new Error('Phone sign-in setup is pending.');
  const [appSdk,authSdk]=await Promise.all([import('firebase/app'),import('firebase/auth')]);
  const existing=appSdk.getApps().find(a=>a.name==='proxic-phone');
  const app=existing??appSdk.initializeApp({apiKey:config.firebaseWebApiKey,projectId:config.firebaseProjectId,authDomain:config.firebaseAuthDomain||config.firebaseProjectId+'.firebaseapp.com',appId:config.firebaseAppId||undefined},'proxic-phone');
  const auth=authSdk.getAuth(app);auth.languageCode=language;await authSdk.setPersistence(auth,authSdk.inMemoryPersistence);
  authRef.current=auth;return auth;
 }
 async function run(action:()=>Promise<void>){setBusy(true);setError('');try{await action();}catch(e){if(activeRef.current)setError(safeError(e));}finally{if(activeRef.current)setBusy(false);}}
 async function send(){
  const normalized=normalizeUSPhone(phone);
  if(!normalized)throw new Error('Enter a U.S. phone number with its area code.');
  if(!consent)throw new Error('Please agree to receive an authentication text.');
  if(cooldown>0)throw new Error('Please wait before requesting another code.');
  const auth=await init(),sdk=await import('firebase/auth');
  if(!captchaRef.current||!activeRef.current)throw new Error('The security challenge is unavailable.');
  verifierRef.current?.clear();verifierRef.current=null;
  captchaRef.current.replaceChildren();
  // Firebase requires a real reCAPTCHA verifier; never disable app verification in production.
  const verifier=new sdk.RecaptchaVerifier(auth,captchaRef.current,{size:'invisible'});
  verifierRef.current=verifier;
  try{
    confirmationRef.current=await sdk.signInWithPhoneNumber(auth,normalized,verifier);
    setSentTo(normalized);setCode('');setCooldown(60);
  }catch(e){verifier.clear();verifierRef.current=null;throw e;}
 }
 async function verify(){
  if(!confirmationRef.current||!/^\d{6}$/.test(code))throw new Error('Enter the six-digit code from the text.');
  const result=await confirmationRef.current.confirm(code);
  const token=await result.user.getIdToken(true);
  await api('session','POST',undefined,token);
  confirmationRef.current=null;setCode('');
  const sdk=await import('firebase/auth');if(authRef.current)await sdk.signOut(authRef.current);
  await onSignedIn();
 }
 return <div>
  <h2>{tr("Continue with phone")}</h2>
  {!config.phoneAuthEnabled?<p className="muted">{tr("Phone text verification is being configured. You can still sign in with email.")}</p>:<>
   {error&&<p className="error" role="alert">{tr(error)}</p>}
   {!sentTo?<form onSubmit={e=>{e.preventDefault();void run(send);}}>
    <label>{tr("U.S. mobile number")}<input type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 123-4567" value={phone} maxLength={25} onChange={e=>setPhone(e.target.value)} required/></label>
    <label className="sms-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required/><span>{tr("I agree to receive a one-time verification text at this number. Message and data rates may apply. Google processes this number to authenticate users and prevent abuse.")}</span></label>
    <button disabled={busy||!consent}>{busy?tr("Requesting code…"):tr("Send text code")}</button>
   </form>:<>
    <p className="muted">{tr("Enter the six-digit code sent to ")}{sentTo}.</p>
    <form onSubmit={e=>{e.preventDefault();void run(verify);}}><label>{tr("Verification code")}<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label><button disabled={busy||code.length!==6}>{busy?tr("Verifying…"):tr("Verify and sign in")}</button></form>
    <div className="account-options"><button className="text-button" disabled={busy||cooldown>0} onClick={()=>void run(send)}>{cooldown>0?tr("Resend in ")+cooldown+'s':tr("Resend code")}</button><button className="text-button" disabled={busy} onClick={()=>{confirmationRef.current=null;setSentTo('');setCode('');setError('');}}>{tr("Change number")}</button></div>
   </>}
   <div ref={captchaRef}/><p className="muted small">{tr("SMS login verifies possession of a phone number. No email address is required.")}</p>
  </>}
  <button type="button" className="text-button" disabled={busy} onClick={onBack}>{tr("Use email instead")}</button>
 </div>;
}
