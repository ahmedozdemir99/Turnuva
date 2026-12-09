import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import './fullScreenPlay.css';

export function FullScreenPlay({title, children, active=true,boardOnly=false,playOnly=false,feedback}:{title:string; children:ReactNode; active?:boolean; boardOnly?:boolean; playOnly?:boolean; feedback?:ReactNode}) {
  const surface=useRef<HTMLDivElement>(null);
  const button=useRef<HTMLButtonElement>(null);
  const [mode,setMode]=useState<'native'|'focus'|null>(null);

  useEffect(()=>{
    const changed=()=>setMode(current => document.fullscreenElement===surface.current?'native':current==='native'?null:current);
    document.addEventListener('fullscreenchange',changed);
    return ()=>document.removeEventListener('fullscreenchange',changed);
  },[]);
  useEffect(()=>{
    if(mode!=='focus')return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    function key(event:KeyboardEvent){
      if(event.key==='Escape'){setMode(null);button.current?.focus();return}
      if(event.key!=='Tab')return;
      const items=[...(surface.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], select:not(:disabled), input:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]')??[])].filter(el=>el.tabIndex>=0&&el.getClientRects().length);
      const first=items[0], last=items.at(-1);
      if(!first||!last)return;
      if(event.shiftKey&&(document.activeElement===first||!surface.current?.contains(document.activeElement))){event.preventDefault();last.focus()}
      if(!event.shiftKey&&(document.activeElement===last||!surface.current?.contains(document.activeElement))){event.preventDefault();first.focus()}
    }
    window.addEventListener('keydown',key);
    return ()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',key)};
  },[mode]);

  useEffect(()=>{
    if(active||!mode)return;
    if(document.fullscreenElement===surface.current)void document.exitFullscreen().catch(()=>{});
    setMode(null);
  },[active,mode]);

  async function toggle(){
    const node=surface.current;
    if(!node)return;
    if(mode){
      if(document.fullscreenElement===node)await document.exitFullscreen().catch(()=>{});
      setMode(null); button.current?.focus({preventScroll:true}); return;
    }
    if(node.requestFullscreen&&document.fullscreenEnabled){
      try{await node.requestFullscreen();setMode('native');return}catch{}
    }
    setMode('focus');
  }
  return <div ref={surface} className="screen-play" data-screen-mode={mode??undefined} data-board-only={boardOnly?true:undefined} data-play-only={playOnly?true:undefined}
    role={mode==='focus'?'dialog':undefined} aria-modal={mode==='focus'?true:undefined}
    aria-label={mode==='focus'?title:undefined}>
    <div className="screen-play-toolbar">
      <span>{title}</span>
      <button ref={button} className="screen-play-button" type="button" onClick={()=>void toggle()}
        aria-label={mode?'Tam Ekrandan Çık':'Tam Ekran'} title={mode?'Tam Ekrandan Çık':undefined} aria-pressed={Boolean(mode)}>
        {mode?<Minimize size={17} aria-hidden="true"/>:<Maximize size={17} aria-hidden="true"/>}
        <span>{mode?'Tam Ekrandan Çık':'Tam Ekran'}</span>
      </button>
    </div>
    {mode&&feedback&&<div className="screen-play-feedback">{feedback}</div>}
    <div className="screen-play-content">{children}</div>
  </div>;
}
