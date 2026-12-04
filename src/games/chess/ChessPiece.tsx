import { useId } from 'react';
import type { Color, PieceSymbol } from 'chess.js';

export const pieceNames: Record<PieceSymbol, string> = {
  k: 'şah', q: 'vezir', r: 'kale', b: 'fil', n: 'at', p: 'piyon',
};

const profiles: Record<PieceSymbol, string> = {
  p: 'M22 47c5-5 8-10 9-18a9 9 0 1 1 10 0c1 8 4 13 9 18Z',
  r: 'M22 46c3-6 5-12 5-20l-6-4V11h7v6h5v-6h6v6h5v-6h7v11l-6 4c0 8 2 14 5 20Z',
  n: 'M19 46c1-8 8-14 15-20l-10 5-6-4 8-12 7-3 1-7 7 5c11 2 17 11 16 23 0 6-2 10-4 13Z',
  b: 'M22 46c4-4 7-10 8-16-5-3-7-7-6-11 1-5 7-10 12-14 5 4 11 9 12 14 1 4-1 8-6 11 1 6 4 12 8 16Z',
  q: 'M20 46c4-7 5-12 4-17l-7-14 11 9 1-13 7 12 7-12 1 13 11-9-7 14c-1 5 0 10 4 17Z',
  k: 'M22 46c3-6 5-12 5-17-6-2-9-7-7-11 3-5 9-6 16 1 7-7 13-6 16-1 2 4-1 9-7 11 0 5 2 11 5 17Z',
};

const detailing: Partial<Record<PieceSymbol, string>> = {
  r: 'M27 26h18m-18 5h18',
  n: 'M42 15c8 4 10 12 9 20m-22-14 3-2',
  b: 'm33 23 7-9m-11 17h14',
  q: 'M25 30h22m-21 4h20',
  k: 'M28 30h16m-14 5h12',
  p: 'M31 30h10',
};

export function ChessPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  const gradient = useId();
  const ivory = color === 'w';
  const edge = ivory ? '#5c412b' : '#101a2a';
  const detail = ivory ? '#997656' : '#94a4a8';

  return <svg aria-hidden="true" focusable="false" viewBox="0 0 72 64" className={`chess-piece-art${ivory ? '' : ' chess-piece-dark'}`}>
    <defs>
      <linearGradient id={gradient} x1="0%" y1="0%" x2="95%" y2="100%">
        <stop offset="0" stopColor={ivory ? '#fff8e5' : '#718287'} />
        <stop offset=".56" stopColor={ivory ? '#edddb7' : '#34484e'} />
        <stop offset="1" stopColor={ivory ? '#b59062' : '#172528'} />
      </linearGradient>
    </defs>
    <g fill={`url(#${gradient})`} stroke={edge} strokeWidth="1.8" strokeLinejoin="round">
      <path d={profiles[type]} />
      {type === 'k' && <path d="M34 15V9h-5V5h5V1h4v4h5v4h-5v6Z" />}
      {type === 'q' && <>{[[16, 14], [29, 10], [43, 10], [56, 14]].map(([x, y]) =>
        <circle key={x} cx={x} cy={y} r="2.5" />)}</>}
      <path d="M22 45h28l3 6H19Zm-4 6h36c3 0 5 2 5 4v4H13v-4c0-2 2-4 5-4Z" />
    </g>
    <path d={detailing[type]} fill="none" stroke={detail} strokeWidth="1.55" strokeLinecap="round" opacity=".9" />
    <path d="M20 54h32m-31-6h30" fill="none" stroke={ivory ? '#fff8e5' : '#8e9c9f'} strokeWidth="1.35" strokeLinecap="round" opacity=".85" />
  </svg>;
}
