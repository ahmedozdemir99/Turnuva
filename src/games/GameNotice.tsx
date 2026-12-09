import type { ReactNode } from 'react';
import { ArrowRight, Check, CircleAlert, Lightbulb, Sparkles, Swords, Trophy } from 'lucide-react';
import './gameMotion.css';

export type NoticeTone = 'turn' | 'hint' | 'success' | 'warning' | 'award' | 'info';
const icons = { turn: Swords, hint: Lightbulb, success: Check, warning: CircleAlert, award: Trophy, info: ArrowRight };
const labels: Record<NoticeTone,string> = {
  turn:'OYUN DURUMU', hint:'İPUCU', success:'DOĞRU', warning:'YENİDEN DENE', award:'TAMAMLANDI', info:'BİLGİ',
};

export function GameNotice({title, detail, tone='info', label, announce=true, actions}:{
  title?:string; detail?:string; tone?:NoticeTone; label?:string; announce?:boolean; actions?:ReactNode;
}) {
  const Icon=icons[tone];
  return <div className="game-notice-region" role={announce?'status':undefined} aria-atomic={announce?true:undefined}>
    {title && <div className="game-notice" data-notice-tone={tone}>
      <div key={tone+':'+title} className="game-notice-text">
        <span className="game-notice-badge" aria-hidden="true"><Icon size={19} strokeWidth={2}/></span>
        <div className="game-notice-copy">
          <span className="game-notice-label" aria-hidden="true">{label??labels[tone]}</span>
          <strong>{title}</strong>
          {detail && <span className="game-notice-detail">{detail}</span>}
        </div>
        {tone==='award'&&<Sparkles className="game-notice-spark" size={24} aria-hidden="true"/>}
      </div>
      {actions&&<div className="game-notice-actions">{actions}</div>}
    </div>}
  </div>;
}
