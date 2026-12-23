'use client';

import {useEffect,useRef,useState} from 'react';
import {useLanguage} from './language-provider';
import {voiceError,voiceLocale} from '../lib/voice';

type SpeechResult={isFinal:boolean;0:{transcript:string}};
type Recognition={
  lang:string;continuous:boolean;interimResults:boolean;maxAlternatives:number;
  onstart:(()=>void)|null;onend:(()=>void)|null;
  onresult:((event:{results:ArrayLike<SpeechResult>})=>void)|null;
  onerror:((event:{error:string})=>void)|null;
  start:()=>void;stop:()=>void;abort:()=>void;
};
type RecognitionConstructor=new()=>Recognition;
type Session={recognition:Recognition;text:string;timer?:ReturnType<typeof setTimeout>;stopping:boolean};
type Phase='idle'|'starting'|'listening'|'stopping';

function browserRecognition(){
  if(typeof window==='undefined'||!window.isSecureContext)return null;
  const browser=window as Window & {SpeechRecognition?:RecognitionConstructor;webkitSpeechRecognition?:RecognitionConstructor};
  return browser.SpeechRecognition||browser.webkitSpeechRecognition||null;
}
function release(session:Session){
  clearTimeout(session.timer);
  const recognition=session.recognition;
  recognition.onend=null;recognition.onerror=null;recognition.onresult=null;recognition.onstart=null;
  try{recognition.abort();}catch{/* already ended */}
}

export default function VoiceCommand({onTranscript,onActiveChange,disabled=false}:{onTranscript:(text:string)=>void;onActiveChange:(active:boolean)=>void;disabled?:boolean}){
  const {tr,language}=useLanguage();
  const [supported,setSupported]=useState<boolean|null>(null);
  const [phase,setPhase]=useState<Phase>('idle');
  const [feedback,setFeedback]=useState('');
  const session=useRef<Session|null>(null);
  useEffect(()=>{
    setSupported(Boolean(browserRecognition()));
    setPhase('idle');setFeedback('');onActiveChange(false);
    function cancelHidden(){
      const current=session.current;
      if(document.hidden&&current){
        session.current=null;release(current);setPhase('idle');onActiveChange(false);
        setFeedback('Voice input stopped. Your existing text is unchanged.');
      }
    }
    document.addEventListener('visibilitychange',cancelHidden);
    return ()=>{
      document.removeEventListener('visibilitychange',cancelHidden);
      const current=session.current;session.current=null;if(current)release(current);
      onActiveChange(false);
    };
  },[language,onActiveChange]);

  function finish(current:Session,error?:string){
    if(session.current!==current)return;
    session.current=null;release(current);setPhase('idle');onActiveChange(false);
    if(current.text){
      onTranscript(current.text);
      setFeedback('Voice command added. Review or edit the text before submitting.');
    }else{
      setFeedback(error||'No speech was recognized. Try again or type your command.');
    }
  }
  function stop(){
    const current=session.current;
    if(!current||current.stopping)return;
    current.stopping=true;setPhase('stopping');clearTimeout(current.timer);
    current.timer=setTimeout(()=>finish(current,'Voice input could not finish. Try again or type your command.'),5000);
    try{current.recognition.stop();}catch{finish(current,'Voice input could not finish. Try again or type your command.');}
  }
  function cancel(){
    const current=session.current;if(!current)return;
    session.current=null;release(current);setPhase('idle');onActiveChange(false);
    setFeedback('Voice input stopped. Your existing text is unchanged.');
  }
  function start(){
    const Constructor=browserRecognition();
    if(!Constructor||disabled||session.current)return;
    setFeedback('');
    let recognition:Recognition;
    try{recognition=new Constructor();}catch{setFeedback('Voice input could not finish. Try again or type your command.');return;}
    const current:Session={recognition,text:'',stopping:false};
    session.current=current;setPhase('starting');onActiveChange(true);
    recognition.lang=voiceLocale(language);recognition.continuous=false;recognition.interimResults=false;recognition.maxAlternatives=1;
    recognition.onstart=()=>{if(session.current===current&&!current.stopping)setPhase('listening');};
    recognition.onresult=event=>{
      if(session.current!==current)return;
      current.text=Array.from(event.results).filter(result=>result.isFinal).map(result=>result[0]?.transcript||'').join(' ').trim();
    };
    recognition.onerror=event=>finish(current,voiceError(event.error));
    recognition.onend=()=>finish(current);
    current.timer=setTimeout(stop,30000);
    try{recognition.start();}catch{finish(current,'Voice input could not finish. Try again or type your command.');}
  }
  const active=phase!=='idle';
  return <div className="voice-command">
    {supported===false?<p className="muted small voice-note">{tr("Voice input is unavailable in this browser. Type your command or use your keyboard's dictation feature.")}</p>:<>
      <div className="voice-actions">
        <button type="button" className="voice-button" data-active={active} aria-pressed={active} disabled={supported!==true||(!active&&disabled)||phase==='stopping'} onClick={active?stop:start}>
          <span className="voice-symbol" aria-hidden="true">{active?'■':'🎙'}</span>
          {active?tr("Stop listening"):tr("Speak your chore")}
        </button>
        {active&&<button type="button" className="secondary-button voice-cancel" onClick={cancel}>{tr("Cancel recording")}</button>}
      </div>
      <p className="muted small voice-note">{tr("Your browser's speech service may process audio online. Proxic receives the text, not an audio recording. Avoid sensitive details.")}</p>
    </>}
    <p role="status" aria-live="polite" className={active?"voice-status":"voice-feedback"}>{phase==='starting'?tr("Waiting for microphone…"):phase==='listening'?tr("Listening… Speak naturally."):phase==='stopping'?tr("Finishing your voice command…"):feedback?tr(feedback):''}</p>
  </div>;
}
