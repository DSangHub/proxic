'use client';
import {useLanguage} from "./language-provider";

import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import proxicMark from './proxic-mark.webp';

const links = [
  {href:'/',label:'Home'},
  {href:'/dashboard',label:'Dashboard'},
  {href:'/assistant',label:'AI Assistant'},
  {href:'/calendar',label:'Calendar'},
  {href:'/proxies',label:'Proxies'},
  {href:'/approvals',label:'Approvals'},
] as const;

export default function SiteNav(){
 const {tr,language,setLanguage}=useLanguage();
  const [open,setOpen]=useState(false);
  const pathname=usePathname();
  const navRef=useRef<HTMLElement>(null);
  const toggleRef=useRef<HTMLButtonElement>(null);

  useEffect(()=>{setOpen(false);},[pathname]);
  useEffect(()=>{
    if(!open)return;
    function onKey(e:KeyboardEvent){
      if(e.key==='Escape'){
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    function onPointer(e:PointerEvent){
      if(e.target instanceof Node && !navRef.current?.contains(e.target))setOpen(false);
    }
    const desktop=window.matchMedia('(min-width: 901px)');
    function onResize(e:MediaQueryListEvent){if(e.matches)setOpen(false);}
    document.addEventListener('keydown',onKey);
    document.addEventListener('pointerdown',onPointer);
    desktop.addEventListener('change',onResize);
    return ()=>{
      document.removeEventListener('keydown',onKey);
      document.removeEventListener('pointerdown',onPointer);
      desktop.removeEventListener('change',onResize);
    };
  },[open]);

  return <nav ref={navRef} className="site-nav" aria-label={tr("Main navigation")}>
    <Link href="/" className="site-brand" aria-label={tr("Proxic home")} onClick={()=>setOpen(false)}>
      <Image className="site-brand-mark" src={proxicMark} width={46} height={46} alt="" priority unoptimized />
      <span>PROXIC</span>
    </Link>
    <button type="button" className="site-language-toggle" aria-label={language==='en'?'Switch to Spanish / Cambiar a español':'Cambiar a inglés / Switch to English'} title={language==='en'?'Español':'English'} onClick={()=>setLanguage(language==='en'?'es':'en')}>
      <span className="language-full" lang={language==='en'?'es':'en'}>{language==='en'?'Español':'English'}</span>
      <span className="language-short" aria-hidden="true">{language==='en'?'ES':'EN'}</span>
    </button>
    <button ref={toggleRef} type="button" className="site-menu-toggle" aria-label={open?tr("Close navigation menu"):tr("Open navigation menu")} aria-expanded={open} aria-controls="site-navigation-links" onClick={()=>setOpen(value=>!value)}>
      <span className="site-menu-icon" aria-hidden="true"><span/><span/><span/></span>
    </button>
    <div id="site-navigation-links" className="site-nav-links" data-open={open}>
      {links.map(({href,label})=><Link key={href} href={href} aria-current={pathname===href?'page':undefined} onClick={()=>setOpen(false)}>{tr(label)}</Link>)}
    </div>
  </nav>;
}
