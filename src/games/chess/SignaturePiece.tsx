import { useId } from 'react';
import type { Color, PieceSymbol } from 'chess.js';

const bodies: Record<PieceSymbol, string> = {
  k: 'M28 48c1-6 1-12-4-16l-4-4c-6-7 2-14 10-10l6 5 6-5c8-4 16 3 10 10l-4 4c-5 4-5 10-4 16l5 5H23Z',
  q: 'M22 36 16 20l12 9 2-13 6 12 6-12 2 13 12-9-6 16c-2 4-5 9-4 13l4 4H22l4-4c1-4-2-9-4-13Z',
  r: 'M19 22V13h7v5h6v-5h8v5h6v-5h7v9l-6 6-2 16 5 5v4H22v-4l5-5-2-16Z',
  b: 'M36 10c4 3 12 10 13 17 1 6-4 10-9 11 0 5 3 10 7 15H25c4-5 7-10 7-15-5-1-10-5-9-11 1-7 9-14 13-17Z',
  n: 'M25 53c2-8 12-14 15-24l-7 5-11 1-4 5-8-4 5-9 11-11 2-8 7 5 6-2c15 4 20 21 11 42Z',
  p: 'M28 46c3-5 4-11 4-15-5-2-7-6-6-10a10 10 0 0 1 20 0c1 4-1 8-6 10 0 4 1 10 4 15l5 7H23Z',
};
const contours: Record<PieceSymbol, string> = {
  k: 'M25 35q11-4 22 0m-19 9q8-2 16 0', q: 'M22 35q14-4 28 0m-24 7q10-3 20 0',
  r: 'M20 22h32m-25 7h18m-18 15h18', b: 'M30 38q6-2 12 0m-12 7q6-2 12 0',
  n: 'M40 16c11 6 13 17 10 28m-33-11 4-3', p: 'M30 33q6 2 12 0m-13 13q7-2 14 0',
};

export function SignaturePiece({type, color}: {type: PieceSymbol; color: Color}) {
  const id = useId();
  const light = color === 'w';
  const stroke = light ? '#473327' : '#d4b989';
  const line = light ? '#845f3e' : '#d4b989';
  const surface = light ? ['#c8a570','#fff9e8','#ebd2a6','#ad7848'] : ['#1c2223','#57534d','#292b2a','#101717'];
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 72 72" className="chess-piece-art chess-piece-signature">
    <defs><linearGradient id={id} x1="0%" x2="100%" y1="25%" y2="65%">
      {surface.map((stopColor,i)=><stop key={stopColor} offset={[0,.31,.63,1][i]} stopColor={stopColor}/>)}
    </linearGradient></defs>
    <ellipse cx="36" cy="64" rx={type==='p'?21:26} ry="3.3" fill="#150c06" opacity=".35"/>
    <g fill={'url(#'+id+')'} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round">
      <path d={bodies[type]}/>
      {type==='k' && <path d="M33 22v-8h-7V9h7V4h6v5h7v5h-7v8l-3 3Z"/>}
      {type==='q' && [[16,19],[30,15],[42,15],[56,19]].map(([x,y])=><circle key={x} cx={x} cy={y} r="3.25"/>)}
      {type==='b' && <circle cx="36" cy="8" r="3.15"/>}
      <path d={type==='p'?'M24 51h24l3 5c4 1 5 4 5 7H16c0-3 1-6 5-7Z':'M22 51h28l4 5c5 1 7 4 7 7H11c0-3 2-6 7-7Z'}/>
    </g>
    <g fill="none" stroke={line} strokeWidth="1.55" strokeLinecap="round">
      <path d={contours[type]}/><path d={type==='p'?'M23 57h26':'M20 57h32'}/>
      {type==='b' && <path d="m33 30 9-11" strokeWidth="3"/>}
    </g>
    {type==='n' && <circle cx="31" cy="22" r="2" fill={line}/>}
    <path d={type==='p'?'M21 60h30':'M17 60h38'} stroke={light?'#fff7dc':'#b78b56'} strokeWidth=".85" strokeLinecap="round"/>
  </svg>;
}
