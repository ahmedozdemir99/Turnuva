import { isClubBuild } from '../../clubMode';
import { useState } from 'react';

export const chessBoards = {
  'ceviz-fildisi': 'Ceviz ve Fildişi',
  'bordo-mavi': 'Bordo Mavi',
  yesil: 'Turnuva Yeşili',
  ceviz: 'Ceviz',
  akcaagac: 'Akçaağaç',
  maun: 'Klasik Maun',
  mermer: 'Klasik Mermer',
  okyanus: 'Okyanus Mavisi',
  gece: 'Gece Mavisi',
  adacayi: 'Adaçayı',
  zumrut: 'Zümrüt',
  grafit: 'Grafit',
  kum: 'Altın Kum',
} as const;

export const chessPieces = {
  signature: 'Turnuva İmza · Fildişi ve Abanoz',
  classic: 'Klasik Staunton',
  neo: 'Modern Neo',
  carved: 'El Oyması Ahşap',
  royal: 'Kraliyet Mermer',
  tournament: 'Turnuva Pro',
} as const;

export const chessSounds = {
  wood: 'Doğal Ahşap',
  club: 'Turnuva',
  soft: 'Yumuşak',
  crystal: 'Kristal',
} as const;

export const chessMotion = {
  smooth: 'Yumuşak geçiş',
  spring: 'Elastik yay',
  glide: 'Süzülen geçiş',
  fast: 'Hızlı geçiş',
  none: 'Kapalı',
} as const;

export const chessEffects = {
  spark: 'Işıltı ve Halka',
  shockwave: 'Dalga Patlaması',
  royal: 'Altın Parıltı',
  classic: 'Sade Vurgu',
  none: 'Kapalı',
} as const;

export type ChessPreferences = {
  board: keyof typeof chessBoards;
  pieces: keyof typeof chessPieces;
  sound: keyof typeof chessSounds;
  motion: keyof typeof chessMotion;
  effectStyle: keyof typeof chessEffects;
  effects: boolean;
  coordinates: boolean;
  targets: boolean;
  muted: boolean;
  volume: number;
};

const clubDefault = isClubBuild;

export const defaultChessPreferences: ChessPreferences = {
  board: clubDefault ? 'ceviz-fildisi' : 'bordo-mavi',
  pieces: clubDefault ? 'signature' : 'classic',
  sound: 'wood',
  motion: 'smooth',
  effectStyle: 'spark',
  effects: true,
  coordinates: true,
  targets: true,
  muted: false,
  volume: 70,
};

const storageKey = 'yap-hamleni-chess-preferences-v1';

function readPreferences(): ChessPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    const defaults = defaultChessPreferences;
    const rawPieces = saved.pieces === 'geometric' ? 'neo' : saved.pieces;
    const legacyEffectsDisabled = saved.effects === false;
    const effectStyle: keyof typeof chessEffects = Object.hasOwn(chessEffects, saved.effectStyle)
      ? saved.effectStyle
      : legacyEffectsDisabled ? 'none' : defaults.effectStyle;
    return {
      board: Object.hasOwn(chessBoards, saved.board) && !(clubDefault && !saved.visualPresetChosen && saved.board === 'bordo-mavi') ? saved.board : defaults.board,
      pieces: Object.hasOwn(chessPieces, rawPieces) && !(clubDefault && !saved.visualPresetChosen && rawPieces === 'classic') ? rawPieces : defaults.pieces,
      sound: Object.hasOwn(chessSounds, saved.sound) ? saved.sound : defaults.sound,
      motion: Object.hasOwn(chessMotion, saved.motion) ? saved.motion : defaults.motion,
      effectStyle,
      effects: effectStyle !== 'none',
      coordinates: typeof saved.coordinates === 'boolean' ? saved.coordinates : defaults.coordinates,
      targets: typeof saved.targets === 'boolean' ? saved.targets : defaults.targets,
      muted: typeof saved.muted === 'boolean' ? saved.muted : localStorage.getItem('zekalig_chess_sound') === 'off',
      volume: Number.isFinite(saved.volume) ? Math.max(0, Math.min(100, saved.volume)) : defaults.volume,
    };
  } catch {
    return defaultChessPreferences;
  }
}

export function useChessPreferences() {
  const [preferences, setPreferences] = useState(readPreferences);
  function update<K extends keyof ChessPreferences>(key: K, value: ChessPreferences[K]) {
    setPreferences(previous => {
      const next = { ...previous, [key]: value };
      if (key === 'effectStyle') {
        next.effects = value !== 'none';
      } else if (key === 'effects') {
        next.effectStyle = value
          ? (previous.effectStyle === 'none' ? 'spark' : previous.effectStyle)
          : 'none';
      }
      try {
        const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
        const visualPresetChosen = key === 'board' || key === 'pieces' || stored?.visualPresetChosen === true;
        localStorage.setItem(storageKey, JSON.stringify({ ...next, visualPresetChosen }));
      } catch {}
      return next;
    });
  }
  return { preferences, update };
}

export type ChessSettingsState = ReturnType<typeof useChessPreferences>;
