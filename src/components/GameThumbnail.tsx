import { useState } from 'react';
import { Grid2X2 } from 'lucide-react';
import { GAMES, getGameLabel } from '../constants/games';
import type { GameType } from '../types/tournament';

interface GameThumbnailProps {
  gameType: GameType;
  customGameName?: string;
  className?: string;
}

export function GameThumbnail({
  gameType,
  customGameName,
  className = 'w-full aspect-[4/3]',
}: GameThumbnailProps) {
  const [hasError, setHasError] = useState(false);
  const meta = GAMES[gameType];
  const label = getGameLabel(gameType, customGameName);

  if (!meta.imagePath || hasError) {
    return (
      <div
        className={`${className} relative overflow-hidden bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center p-4 text-slate-600`}
        aria-label={label}
      >
        <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-2">
          <Grid2X2 className="w-5 h-5 text-slate-700" />
        </div>
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        <span className="text-xs text-slate-500 mt-0.5 text-center line-clamp-1">
          {meta.shortDesc}
        </span>
      </div>
    );
  }

  return (
    <div className={`${className} relative overflow-hidden bg-slate-100`}>
      <img
        src={meta.imagePath}
        alt={`${label} tahtası`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
