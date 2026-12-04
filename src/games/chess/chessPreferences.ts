import { useState } from 'react';

export const chessBoards = {
  'bordo-mavi': 'Bordo Mavi', yesil: 'Turnuva Yeşili', akcaagac: 'Akçaağaç', ceviz: 'Ceviz', gece: 'Gece', adacayi: 'Adaçayı',
} as const;
export const chessPieces = { classic: 'Klasik', carved: 'Oyma', geometric: 'Geometrik' } as const;
export const chessSounds = { wood: 'Doğal Ahşap', club: 'Turnuva' } as const;
export const chessMotion = { smooth: 'Yumuşak geçiş', fast: 'Hızlı geçiş', none: 'Kapalı' } as const;

export type ChessPreferences = {
  board: keyof typeof chessBoards;
  pieces: keyof typeof chessPieces;
  sound: keyof typeof chessSounds;
  motion: keyof typeof chessMotion;
  effects: boolean;
  coordinates: boolean;
  targets: boolean;
  muted: boolean;
  volume: number;
};

export const defaultChessPreferences: ChessPreferences = {
  board: 'bordo-mavi', pieces: 'classic', sound: 'wood', motion: 'smooth',
  effects: true, coordinates: true, targets: true, muted: false, volume: 70,
};
const storageKey = 'yap-hamleni-chess-preferences-v1';

function readPreferences(): ChessPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    const defaults = defaultChessPreferences;
    return {
      board: Object.hasOwn(chessBoards, saved.board) ? saved.board : defaults.board,
      pieces: Object.hasOwn(chessPieces, saved.pieces) ? saved.pieces : defaults.pieces,
      sound: Object.hasOwn(chessSounds, saved.sound) ? saved.sound : defaults.sound,
      motion: Object.hasOwn(chessMotion, saved.motion) ? saved.motion : defaults.motion,
      effects: typeof saved.effects === 'boolean' ? saved.effects : defaults.effects,
      coordinates: typeof saved.coordinates === 'boolean' ? saved.coordinates : defaults.coordinates,
      targets: typeof saved.targets === 'boolean' ? saved.targets : defaults.targets,
      muted: typeof saved.muted === 'boolean' ? saved.muted : localStorage.getItem('zekalig_chess_sound') === 'off',
      volume: Number.isFinite(saved.volume) ? Math.max(0, Math.min(100, saved.volume)) : defaults.volume,
    };
  } catch { return defaultChessPreferences; }
}

export function useChessPreferences() {
  const [preferences, setPreferences] = useState(readPreferences);
  function update<K extends keyof ChessPreferences>(key: K, value: ChessPreferences[K]) {
    setPreferences(previous => {
      const next = { ...previous, [key]: value };
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  }
  return { preferences, update };
}

export type ChessSettingsState = ReturnType<typeof useChessPreferences>;
