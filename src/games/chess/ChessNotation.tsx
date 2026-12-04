import { useMemo, useState } from 'react';
import type { Chess } from 'chess.js';

const turkishPieces: Record<string, string> = { K: 'Ş', Q: 'V', R: 'K', B: 'F', N: 'A' };

export function turkishNotation(san: string) {
  return san.replace(/^[KQRBN]|(?<==)[QRBN]/g, piece => turkishPieces[piece]);
}

export function ChessNotation({ position }: { position: Chess }) {
  const [message, setMessage] = useState('');
  const moves = useMemo(() => position.history({ verbose: true }), [position]);
  const rows = useMemo(() => {
    const numbered = new Map<number, { white?: string; black?: string }>();
    for (const move of moves) {
      const number = Number(move.before.split(' ')[5]);
      const row = numbered.get(number) ?? {};
      row[move.color === 'w' ? 'white' : 'black'] = turkishNotation(move.san);
      numbered.set(number, row);
    }
    return [...numbered];
  }, [moves]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(position.pgn());
      setMessage('PGN panoya kopyalandı.');
    } catch { setMessage('PGN kopyalanamadı. PGN dosyasını indirebilirsin.'); }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([position.pgn()], { type: 'application/x-chess-pgn' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yap-hamleni-satranc.pgn';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const buttonStyle = 'rounded-md border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-900 disabled:opacity-50';
  return <details className="max-w-[37rem] min-w-0 rounded-xl border border-indigo-200 bg-white text-slate-900">
    <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-indigo-950">
      Hamle Notasyonu <span className="ml-1 font-normal text-slate-600">· {moves.length} hamle</span>
    </summary>
    <div className="space-y-3 border-t border-indigo-100 p-3 sm:p-4">
      {rows.length ? <div className="max-h-60 overflow-auto rounded-lg border border-indigo-100">
        <table className="w-full text-left font-mono text-sm">
          <thead className="sticky top-0 bg-indigo-50 text-indigo-950">
            <tr>{['Tur', 'Beyaz', 'Siyah'].map(label => <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-indigo-100">
            {rows.map(([number, row]) => <tr key={number} className="last:bg-sky-50">
              <th scope="row" className="px-3 py-1.5">{number}.</th>
              <td className="px-3 py-1.5">{row.white ?? '—'}</td>
              <td className="px-3 py-1.5">{row.black ?? '—'}</td>
            </tr>)}
          </tbody>
        </table>
      </div> : <p className="text-sm text-slate-600">İlk hamleyi yaptığında burada görünecek.</p>}
      <p className="text-xs leading-relaxed text-slate-700">Ş şah, V vezir, K kale, F fil, A at. Piyon hamlesinde harf yazılmaz. <b>x</b> alma, <b>+</b> şah, <b>#</b> mat, <b>O-O</b> kısa rok, <b>O-O-O</b> uzun rok. Örneğin <b>Af3</b>, atın f3’e gittiğini gösterir.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void copy()} disabled={!moves.length} className={buttonStyle}>PGN kopyala</button>
        <button type="button" onClick={download} disabled={!moves.length} className={buttonStyle}>PGN indir</button>
      </div>
      {message && <p role="status" className="text-xs text-slate-700">{message}</p>}
    </div>
  </details>;
}
