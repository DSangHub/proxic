'use client';

import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {translate,type Language} from '../lib/translations';

const LanguageContext=createContext({language:'en' as Language,setLanguage:(_language:Language)=>{},tr:(text:string)=>text,locale:'en-US'});

export function LanguageProvider({children}:{children:ReactNode}){
  const [language,setState]=useState<Language>('en');
  useEffect(()=>{
    try{const stored=localStorage.getItem('proxic-language');if(stored==='es'||stored==='en')setState(stored);}catch{/* preference storage is optional */}
  },[]);
  useEffect(()=>{
    document.documentElement.lang=language;
    document.title=language==='es'?'Proxic — Aprovecha mejor tu tiempo':'Proxic — Do more with your time';
  },[language]);
  function setLanguage(next:Language){
    setState(next);
    try{localStorage.setItem('proxic-language',next);}catch{/* preference storage is optional */}
  }
  return <LanguageContext.Provider value={{language,setLanguage,tr:text=>translate(language,text),locale:language==='es'?'es-US':'en-US'}}>{children}</LanguageContext.Provider>;
}
export function useLanguage(){return useContext(LanguageContext);}
