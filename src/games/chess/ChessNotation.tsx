import { useEffect, useMemo, useRef, useState } from 'react';
import type { Chess } from 'chess.js';
import { Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Compass, Copy, Download, Zap } from 'lucide-react';
import { GameNotice } from '../GameNotice';
import { analyzeChessMatch } from './chessAnalysis';

const turkishPieces: Record<string, string> = { K: 'Ş', Q: 'V', R: 'K', B: 'F', N: 'A' };

export function turkishNotation(san: string) {
  return san.replace(/^[KQRBN]|(?<==)[QRBN]/g, piece => turkishPieces[piece]);
}

export function ChessNotation({ position, viewPly = null, onSelectPly }: {
  position: Chess;
  viewPly?: number | null;
  onSelectPly?: (ply: number | null) => void;
}) {
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const scrollBoxRef = useRef<HTMLDivElement>(null);

  const moves = useMemo(() => position.history({ verbose: true }), [position]);
  const activePly = viewPly === null ? moves.length : viewPly;
  const insights = useMemo(() => analyzeChessMatch(position, activePly), [position, activePly]);

  const rows = useMemo(() => {
    const grouped: { number: number; white?: { san: string; ply: number }; black?: { san: string; ply: number } }[] = [];
    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      const moveNumber = Number(move.before.split(' ')[5]);
      const san = turkishNotation(move.san);
      const ply = i + 1;
      if (move.color === 'w' || grouped.length === 0) {
        grouped.push({
          number: moveNumber,
          white: move.color === 'w' ? { san, ply } : undefined,
          black: move.color === 'b' ? { san, ply } : undefined,
        });
      } else {
        grouped[grouped.length - 1].black = { san, ply };
      }
    }
    return grouped;
  }, [moves]);

  useEffect(() => {
    if (viewPly === null && scrollBoxRef.current) {
      scrollBoxRef.current.scrollTop = scrollBoxRef.current.scrollHeight;
    }
  }, [moves.length, viewPly]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(position.pgn());
      setCopied(true);
      setMessage('PGN kopyalandı.');
      window.setTimeout(() => { setCopied(false); setMessage(''); }, 2000);
    } catch {
      setMessage('PGN kopyalanamadı. İndirebilirsiniz.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([position.pgn()], { type: 'application/x-chess-pgn' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yap-hamleni-satranc.pgn';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const navBtn =
    'grid size-8 shrink-0 place-items-center rounded-md border border-indigo-200 bg-white text-indigo-950 hover:bg-indigo-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors';
  const actionBtn =
    'inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold leading-none text-indigo-900 hover:bg-indigo-50 disabled:opacity-45 cursor-pointer transition-colors';

  return (
    <section
      aria-label="Hamle Notasyonu"
      className="flex min-w-0 flex-col rounded-xl border border-indigo-200 bg-white text-slate-900 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5">
        <div className="flex items-baseline gap-2">
          <h3 className="text-sm font-bold text-indigo-950">Hamle Notasyonu</h3>
          <span className="text-xs font-medium tabular-nums text-slate-600">
            {moves.length} hamle
          </span>
        </div>
        {onSelectPly && (
          <div className="flex items-center gap-1" role="group" aria-label="Hamle geçmişinde gezin">
            <button
              type="button"
              className={navBtn}
              disabled={!moves.length || activePly === 0}
              onClick={() => onSelectPly(0)}
              title="Başlangıç konumu"
              aria-label="Başlangıç konumu"
            >
              <ChevronsLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={navBtn}
              disabled={!moves.length || activePly === 0}
              onClick={() => onSelectPly(Math.max(0, activePly - 1))}
              title="Önceki hamle"
              aria-label="Önceki hamle"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={navBtn}
              disabled={!moves.length || activePly >= moves.length}
              onClick={() => onSelectPly(activePly + 1 >= moves.length ? null : activePly + 1)}
              title="Sonraki hamle"
              aria-label="Sonraki hamle"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={navBtn}
              disabled={!moves.length || viewPly === null}
              onClick={() => onSelectPly(null)}
              title="Canlı konuma dön"
              aria-label="Canlı konuma dön"
            >
              <ChevronsRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {moves.length > 0 && (
        <div className="space-y-1.5 border-b border-indigo-100 bg-sky-50/55 px-3.5 py-2.5 text-xs leading-relaxed">
          <div className="flex items-start gap-2 text-sky-950">
            <Compass className="mt-0.5 size-3.5 shrink-0 text-sky-700" aria-hidden="true" />
            <p className="min-w-0">
              <span className="font-bold">Açılış: </span>
              <span className="font-semibold text-indigo-950">
                {insights.opening ? `${insights.opening.name} (${insights.opening.eco})` : 'Serbest açılış'}
              </span>
            </p>
          </div>
          {insights.currentTactics.length > 0 && (
            <div className="flex items-start gap-2 text-[#5e1435]">
              <Zap className="mt-0.5 size-3.5 shrink-0 text-[#781e48]" aria-hidden="true" />
              <p className="min-w-0">
                <span className="font-bold">
                  {insights.currentTactics.map((item) => item.label).join(', ')}:
                </span>{' '}
                <span>{insights.currentTactics[0].detail}</span>
              </p>
            </div>
          )}
          {insights.seenTactics.length > 0 && (
            <p className="text-[11px] font-medium text-slate-700">
              <span className="font-semibold text-slate-900">Maçta görülen taktikler:</span>{' '}
              {insights.seenTactics.join(' · ')}
            </p>
          )}
        </div>
      )}

      <div
        ref={scrollBoxRef}
        className="h-52 overflow-y-auto border-b border-indigo-100 bg-slate-50/40 sm:h-64"
      >
        {rows.length ? (
          <table className="w-full text-left font-mono text-sm tabular-nums">
            <thead className="sticky top-0 z-10 bg-indigo-50/95 text-xs text-indigo-950 backdrop-blur-xs">
              <tr>
                <th scope="col" className="w-12 px-3 py-1.5 font-semibold">#</th>
                <th scope="col" className="px-2 py-1.5 font-semibold">Beyaz</th>
                <th scope="col" className="px-2 py-1.5 font-semibold">Siyah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100/70">
              {rows.map((row) => (
                <tr key={row.number} className="hover:bg-indigo-50/40">
                  <th scope="row" className="px-3 py-1 text-xs font-semibold text-slate-500">{row.number}.</th>
                  <td className="px-1 py-0.5">
                    {row.white ? (
                      onSelectPly ? (
                        <button
                          type="button"
                          onClick={() => onSelectPly(row.white!.ply >= moves.length ? null : row.white!.ply)}
                          className={`w-full rounded px-2 py-1 text-left transition-colors cursor-pointer ${
                            activePly === row.white.ply
                              ? 'bg-sky-100 font-bold text-sky-950 ring-1 ring-sky-300'
                              : 'hover:bg-slate-100 text-slate-900'
                          }`}
                        >
                          {row.white.san}
                        </button>
                      ) : (
                        <span className="inline-block px-2 py-1">{row.white.san}</span>
                      )
                    ) : '—'}
                  </td>
                  <td className="px-1 py-0.5">
                    {row.black ? (
                      onSelectPly ? (
                        <button
                          type="button"
                          onClick={() => onSelectPly(row.black!.ply >= moves.length ? null : row.black!.ply)}
                          className={`w-full rounded px-2 py-1 text-left transition-colors cursor-pointer ${
                            activePly === row.black.ply
                              ? 'bg-sky-100 font-bold text-sky-950 ring-1 ring-sky-300'
                              : 'hover:bg-slate-100 text-slate-900'
                          }`}
                        >
                          {row.black.san}
                        </button>
                      ) : (
                        <span className="inline-block px-2 py-1">{row.black.san}</span>
                      )
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid h-full place-items-center p-4 text-center text-sm text-slate-500">
            İlk hamleyi yaptığınızda notasyon burada anlık olarak sıralanacak.
          </div>
        )}
      </div>

      <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => void copy()} disabled={!moves.length} className={actionBtn}>
              {copied ? <Check className="size-3.5 text-emerald-700" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              {copied ? 'Kopyalandı' : 'PGN kopyala'}
            </button>
            <button type="button" onClick={download} disabled={!moves.length} className={actionBtn}>
              <Download className="size-3.5" aria-hidden="true" /> PGN indir
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowLegend(v => !v)}
            aria-expanded={showLegend}
            className="inline-flex min-h-8 items-center text-xs font-semibold text-sky-800 hover:text-sky-950 underline cursor-pointer whitespace-nowrap"
          >
            {showLegend ? 'Kısaltmaları gizle' : 'Kısaltmalar'}
          </button>
        </div>
        {showLegend && (
          <p className="rounded-lg bg-slate-50 p-2 text-xs leading-relaxed text-slate-700">
            <b>Ş</b> şah, <b>V</b> vezir, <b>K</b> kale, <b>F</b> fil, <b>A</b> at. Piyon hamlesinde harf yazılmaz. <b>x</b> alma, <b>+</b> şah, <b>#</b> mat, <b>O-O</b> kısa rok, <b>O-O-O</b> uzun rok.
          </p>
        )}
        <GameNotice compact title={message||undefined} tone="info"/>
      </div>
    </section>
  );
}
