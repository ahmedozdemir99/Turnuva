import { useId } from 'react';
import { SignaturePiece } from './SignaturePiece';
import type { ChessPreferences } from './chessPreferences';
import type { Color, PieceSymbol } from 'chess.js';

export const pieceNames: Record<PieceSymbol, string> = {
  k: 'şah', q: 'vezir', r: 'kale', b: 'fil', n: 'at', p: 'piyon',
};

const carvedProfiles: Record<PieceSymbol, string> = {
  p: 'M22 47c5-5 8-10 9-18a9 9 0 1 1 10 0c1 8 4 13 9 18Z',
  r: 'M22 46c3-6 5-12 5-20l-6-4V11h7v6h5v-6h6v6h5v-6h7v11l-6 4c0 8 2 14 5 20Z',
  n: 'M19 46c1-8 8-14 15-20l-10 5-6-4 8-12 7-3 1-7 7 5c11 2 17 11 16 23 0 6-2 10-4 13Z',
  b: 'M22 46c4-4 7-10 8-16-5-3-7-7-6-11 1-5 7-10 12-14 5 4 11 9 12 14 1 4-1 8-6 11 1 6 4 12 8 16Z',
  q: 'M20 46c4-7 5-12 4-17l-7-14 11 9 1-13 7 12 7-12 1 13 11-9-7 14c-1 5 0 10 4 17Z',
  k: 'M22 46c3-6 5-12 5-17-6-2-9-7-7-11 3-5 9-6 16 1 7-7 13-6 16-1 2 4-1 9-7 11 0 5 2 11 5 17Z',
};

const carvedDetailing: Partial<Record<PieceSymbol, string>> = {
  r: 'M27 26h18m-18 5h18',
  n: 'M42 15c8 4 10 12 9 20m-22-14 3-2',
  b: 'm33 23 7-9m-11 17h14',
  q: 'M25 30h22m-21 4h20',
  k: 'M28 30h16m-14 5h12',
  p: 'M31 30h10',
};

interface StauntonPalette {
  lightTop: string;
  lightBottom: string;
  lightStroke: string;
  lightDetail: string;
  darkTop: string;
  darkBottom: string;
  darkStroke: string;
  darkDetail: string;
  accentLight: string;
  accentDark: string;
}

const stauntonPalettes: Record<'neo' | 'royal' | 'tournament', StauntonPalette> = {
  neo: {
    lightTop: '#ffffff',
    lightBottom: '#dce4ef',
    lightStroke: '#3b4a62',
    lightDetail: '#4c5e7a',
    darkTop: '#4c5b73',
    darkBottom: '#1f293b',
    darkStroke: '#101724',
    darkDetail: '#cbd5e1',
    accentLight: '#ffffff',
    accentDark: '#64748b',
  },
  royal: {
    lightTop: '#fffdf7',
    lightBottom: '#dfd2b8',
    lightStroke: '#5b4328',
    lightDetail: '#8f6934',
    darkTop: '#3e424e',
    darkBottom: '#13161e',
    darkStroke: '#090b10',
    darkDetail: '#e0be70',
    accentLight: '#d8b467',
    accentDark: '#e2c178',
  },
  tournament: {
    lightTop: '#f8fafc',
    lightBottom: '#e2e8f0',
    lightStroke: '#1e293b',
    lightDetail: '#334155',
    darkTop: '#293241',
    darkBottom: '#111827',
    darkStroke: '#090d16',
    darkDetail: '#e2e8f0',
    accentLight: '#f8fafc',
    accentDark: '#94a3b8',
  },
};

function renderStauntonPiece(
  type: PieceSymbol,
  ivory: boolean,
  fill: string,
  stroke: string,
  detail: string,
  accent: string,
) {
  const sw = '1.5';
  switch (type) {
    case 'p':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle cx="22.5" cy="11.5" r="4.6" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path
            d="M15.8 33.2c0-5.4 3-9.3 4-12.5-2.2-1.1-2-3.4 2.7-3.4 4.7 0 4.9 2.3 2.7 3.4 1 3.2 4 7.1 4 12.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path
            d="M11.5 39c0-3 3.3-5.6 11-5.6s11 2.6 11 5.6Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path d="M16.8 33.2h11.4" stroke={accent} strokeWidth="1.2" />
        </g>
      );
    case 'r':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M11 14V9h4v2.3h5V9h5v2.3h5V9h4v5l-3 2.6V30l2.2 2.4V36h2.8v3H9v-3h2.8v-3.6L14 30V16.6Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path d="M14 16.6h17M14 30h17M12 36h21" fill="none" stroke={detail} strokeWidth="1.2" />
          <path d="M12.2 32.4h20.6" fill="none" stroke={accent} strokeWidth="1.2" />
        </g>
      );
    case 'n':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M22 10.2C32.5 11.2 38 18.2 37.4 39H14.6c.2-8.2 9.4-6.4 8.2-20.4"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path
            d="M23.5 18.2c.4 2.9-5.3 7.2-7.8 8.8-2.8 1.9-2.7 4.2-4.7 3.8-.9-.8 1.4-2.8 0-2.8-1 0 .2 1.2-1 2-1 0-4 .9-4-4 0-2 5.9-11.8 5.9-11.8s1.9-1.9 2-3.5c-.7-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.8-2 2.5-3c1 0 1 3 1 3"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path d="M11.5 39h23.5v-3.2H11.5Z" fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx="15" cy="15.5" r="1.05" fill={detail} />
          <circle cx="9.2" cy="25.4" r="0.85" fill={detail} />
          <path
            d="M25.2 12.2c4.4 2.4 8.2 7.8 8.6 19.6"
            fill="none"
            stroke={accent}
            strokeWidth="1.3"
          />
        </g>
      );
    case 'b':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle cx="22.5" cy="8" r="2.2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path
            d="M15 32c2.5 2.4 12.5 2.4 15 0 .4-1.3 0-2 0-2 0-2.4-2.4-3.8-2.4-3.8 5.4-1.5 5.9-11.3-5.1-15.4-11 4.1-10.5 13.9-5.1 15.4 0 0-2.4 1.4-2.4 3.8 0 0-.4.7 0 2Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path
            d="M9 36.2c3.4-.9 10.1.4 13.5-2 3.4 2.4 10.1 1.1 13.5 2 0 0 1.6.5 2.8 1.9-.6.9-1.5.9-2.8.4-3.4-.9-10.1.5-13.5-.9-3.4 1.4-10.1 0-13.5.9-1.3.5-2.2.5-2.8-.4 1.2-1.8 2.8-1.9 2.8-1.9Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path d="M17.5 26.2h10M15.4 29.8h14.2" fill="none" stroke={accent} strokeWidth="1.2" />
          <path d="M22.5 15.5v5.2M19.9 18.1h5.2" fill="none" stroke={detail} strokeWidth="1.45" />
        </g>
      );
    case 'q':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M9 26.2c8.5-1.5 21-1.5 27 0l2.4-12.4-7.4 11.2-.3-13.8-5.2 13.3-3-14.2-3 14.2-5.2-13.3L14 25 6.6 13.8Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path
            d="M9 26.2c0 2 1.5 2 2.5 3.9 1 1.4 1 1 .5 3.4-1.5 1-1.5 2.5-1.5 2.5-1.4 1.4.5 2.4.5 2.4 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.4 0 0 .5-1.5-1-2.5-.5-2.4-.5-2 .5-3.4 1-1.9 2.5-1.9 2.5-3.9-8.5-1.5-18.5-1.5-27 0Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {[[6.3, 12], [14, 9.2], [22.5, 8], [31, 9.2], [38.7, 12]].map(([cx, cy]) => (
            <circle key={cx} cx={cx} cy={cy} r="2" fill={ivory ? accent : fill} stroke={stroke} strokeWidth="1.25" />
          ))}
          <path d="M12 33.4c6.5-1.1 14.5-1.1 21 0M11 36c7-1.1 16-1.1 23 0" fill="none" stroke={detail} strokeWidth="1.15" />
        </g>
      );
    case 'k':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M22.5 11.6V6M19.8 8.3h5.4" fill="none" stroke={stroke} strokeWidth="1.8" />
          <path
            d="M22.5 24.5s4.3-7.1 2.9-10c0 0-1-2.4-2.9-2.4-1.9 0-2.9 2.4-2.9 2.4-1.4 2.9 2.9 10 2.9 10Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path
            d="M11.6 36.8c5.5 3.4 16.3 3.4 21.8 0v-7s8.6-4.4 5.7-10.3c-3.9-6.3-13.2-3.4-16.6 4v3.4-3.4c-3.4-7.4-12.7-10.3-16.1-4-3.1 5.9 5.2 10.3 5.2 10.3Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <path
            d="M11.8 29.8c5.5-2.8 15.9-2.8 21.4 0M11.8 33.3c5.5-2.8 15.9-2.8 21.4 0M11.8 36.6c5.5-2.8 15.9-2.8 21.4 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.2"
          />
        </g>
      );
  }
}

export function ChessPiece({ type, color, style = 'classic' }: { type: PieceSymbol; color: Color; style?: ChessPreferences['pieces'] }) {
  const gradient = useId();
  const ivory = color === 'w';

  if (style === 'signature') return <SignaturePiece type={type} color={color} />;

  if (style === 'classic') {
    return (
      <svg aria-hidden="true" focusable="false" viewBox="0 0 40 40" className="chess-piece-art">
        <use href={`/games/chess/classic-pieces.svg#${color}${type}`} />
      </svg>
    );
  }

  if (style === 'neo' || style === 'royal' || style === 'tournament') {
    const p = stauntonPalettes[style];
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 45 45"
        className={`chess-piece-art${ivory ? '' : ' chess-piece-dark'}`}
      >
        <defs>
          <linearGradient id={gradient} x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0" stopColor={ivory ? p.lightTop : p.darkTop} />
            <stop offset="1" stopColor={ivory ? p.lightBottom : p.darkBottom} />
          </linearGradient>
        </defs>
        {renderStauntonPiece(
          type,
          ivory,
          `url(#${gradient})`,
          ivory ? p.lightStroke : p.darkStroke,
          ivory ? p.lightDetail : p.darkDetail,
          ivory ? p.accentLight : p.accentDark,
        )}
      </svg>
    );
  }

  const edge = ivory ? '#5c412b' : '#101a2a';
  const detail = ivory ? '#997656' : '#94a4a8';

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 72 64" className={`chess-piece-art${ivory ? '' : ' chess-piece-dark'}`}>
      <defs>
        <linearGradient id={gradient} x1="0%" y1="0%" x2="95%" y2="100%">
          <stop offset="0" stopColor={ivory ? '#fff8e5' : '#718287'} />
          <stop offset=".56" stopColor={ivory ? '#edddb7' : '#34484e'} />
          <stop offset="1" stopColor={ivory ? '#b59062' : '#172528'} />
        </linearGradient>
      </defs>
      <g fill={`url(#${gradient})`} stroke={edge} strokeWidth="1.8" strokeLinejoin="round">
        <path d={carvedProfiles[type]} />
        {type === 'k' && <path d="M34 15V9h-5V5h5V1h4v4h5v4h-5v6Z" />}
        {type === 'q' && <>{[[16, 14], [29, 10], [43, 10], [56, 14]].map(([x, y]) =>
          <circle key={x} cx={x} cy={y} r="2.5" />)}</>}
        <path d="M22 45h28l3 6H19Zm-4 6h36c3 0 5 2 5 4v4H13v-4c0-2 2-4 5-4Z" />
      </g>
      <path d={carvedDetailing[type]} fill="none" stroke={detail} strokeWidth="1.55" strokeLinecap="round" opacity=".9" />
      <path d="M20 54h32m-31-6h30" fill="none" stroke={ivory ? '#fff8e5' : '#8e9c9f'} strokeWidth="1.35" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}
