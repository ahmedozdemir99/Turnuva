import { Settings2, Sparkles, Volume2 } from 'lucide-react';
import { ChessPiece } from './ChessPiece';
import { chessBoards, chessEffects, chessMotion, chessPieces, chessSounds, type ChessSettingsState } from './chessPreferences';
import { useChessAudio } from './useChessAudio';

export function ChessSettings({ preferences, update }: ChessSettingsState) {
  const audio = useChessAudio(preferences);
  const selectClass = 'min-h-10 min-w-0 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-normal';
  return <details className="max-w-[37rem] rounded-xl border border-indigo-200 bg-white text-slate-900">
    <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-semibold text-indigo-950">
      <span className="inline-flex items-center gap-2"><Settings2 className="size-4" aria-hidden="true" /> Tahta, taş, animasyon ve ses ayarları</span>
    </summary>
    <div className="space-y-4 border-t border-indigo-100 px-4 py-4">
      <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950"
        onClick={() => { update('board', 'ceviz-fildisi'); update('pieces', 'signature'); }}>
        <Sparkles className="size-4 shrink-0" aria-hidden="true" /> Turnuva İmza görünümünü uygula
      </button>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Tahta
          <select className={selectClass} aria-label="Tahta" value={preferences.board} onChange={e => update('board', e.target.value as keyof typeof chessBoards)}>
            {Object.entries(chessBoards).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Taşlar
          <select className={selectClass} aria-label="Taşlar" value={preferences.pieces} onChange={e => update('pieces', e.target.value as keyof typeof chessPieces)}>
            {Object.entries(chessPieces).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Hamle animasyonu
          <select className={selectClass} aria-label="Hamle animasyonu" value={preferences.motion} onChange={e => update('motion', e.target.value as keyof typeof chessMotion)}>
            {Object.entries(chessMotion).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Efekt stili
          <select className={selectClass} aria-label="Efekt stili" value={preferences.effectStyle} onChange={e => update('effectStyle', e.target.value as keyof typeof chessEffects)}>
            {Object.entries(chessEffects).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label className="col-span-2 grid min-w-0 gap-1 text-sm font-semibold">Ses teması
          <select className={selectClass} aria-label="Ses teması" value={preferences.sound} onChange={e => update('sound', e.target.value as keyof typeof chessSounds)}>
            {Object.entries(chessSounds).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      </div>
      <label className="flex items-center justify-between gap-3 text-sm font-semibold">
        Ses düzeyi <input type="range" min={0} max={100} step={5} value={preferences.volume} onChange={e => update('volume', Number(e.target.value))} />
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-3 text-sm">
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={!preferences.muted} onChange={e => update('muted', !e.target.checked)} /> Sesi aç</label>
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={preferences.coordinates} onChange={e => update('coordinates', e.target.checked)} /> Koordinatlar</label>
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={preferences.targets} onChange={e => update('targets', e.target.checked)} /> Hamle işaretleri</label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div aria-hidden="true" className="grid w-full max-w-72 grid-cols-6 overflow-hidden rounded-md border border-slate-200" data-board-theme={preferences.board}>
          {(['k', 'q', 'r', 'b', 'n', 'p'] as const).flatMap((piece, i) => (['w', 'b'] as const).map((color, row) =>
            <span key={color+piece} data-dark={(i+row)%2===1} className="chess-square grid aspect-square w-full place-items-center" style={{ gridRow: row+1, gridColumn: i+1 }}>
              <ChessPiece type={piece} color={color} style={preferences.pieces} />
            </span>))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
            <Sparkles className="size-3.5 text-indigo-500" aria-hidden="true" />
            {chessEffects[preferences.effectStyle]}
          </span>
          <button type="button" disabled={preferences.muted || !preferences.volume}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3.5 py-2 text-sm font-semibold leading-none text-indigo-950 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
            onClick={() => { void audio.unlock().then(() => audio.play('castle')); }}>
            <Volume2 className="size-4 shrink-0" aria-hidden="true" /> Sesi dene
          </button>
        </div>
      </div>
      <a href="/games/chess/credits.txt" target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-sky-800 underline">Taş ve ses kaynakları</a>
    </div>
  </details>;
}
