import type {Language} from './translations';

export function voiceLocale(language:Language){return language==='es'?'es-US':'en-US';}

export function appendVoiceText(previous:string,transcript:string,maxLength:number){
  const spoken=transcript.trim();
  if(!spoken || previous.length>=maxLength)return previous;
  const separator=previous&&!/\s$/.test(previous)?' ':'';
  const available=maxLength-previous.length-separator.length;
  if(available<=0)return previous;
  return previous+separator+spoken.slice(0,available);
}

export function voiceError(code:string){
  switch(code){
    case 'not-allowed': case 'service-not-allowed': return 'Microphone access was denied. Allow microphone access in your browser or type your command.';
    case 'audio-capture': return 'No microphone was found. Check your microphone or type your command.';
    case 'no-speech': return 'No speech was recognized. Try again or type your command.';
    case 'network': return 'Speech recognition is unavailable. Check your connection or type your command.';
    case 'language-not-supported': return 'Voice input is unavailable in this language. Type your command instead.';
    default: return 'Voice input could not finish. Try again or type your command.';
  }
}
