import { GameNotice } from './GameNotice';
import { FullScreenPlay } from './FullScreenPlay';
import type { GameResult } from '../classroom/protocol';
import { newResultId } from '../classroom/client';
import { useEffect, useState } from 'react';
import type { Difficulty } from './boardGames';
import { newPuzzle, validCell, type PuzzleKind } from './puzzles';
import { matchesRebusAnswer, rebusSource, rebuses } from './rebuses';
import { primaryButton, secondaryButton } from './BoardDesk';

const puzzleTitles: Record<PuzzleKind, string> = {
  sudoku: 'Sudoku',
  kendoku: 'Kendoku',
  apartman: 'Apartman',
};

const rules: Record<PuzzleKind, string> = {
  sudoku: 'Her satıra, sütuna ve 3 × 3 kutuya 1–9 arasındaki sayıları birer kez yerleştirin.',
  kendoku: 'Her satır ve sütunda sayılar birer kez kullanılmalı. Kesikli çizgiyle ayrılan gruptaki sayılar, köşede verilen işlemin sonucunu vermeli.',
  apartman: 'Sayılar bina yüksekliğini gösterir. Her satır ve sütunda her yükseklik bir kez kullanılır. Kenardaki sayı, o yönden görünen bina sayısıdır. Uzun binalar arkalarındaki kısa binaları örter.',
};

export function PuzzleDesk({ kind, difficulty, onResult }: { kind: PuzzleKind; difficulty: Difficulty; onResult?: (result: GameResult) => void }) {
  const [resultId, setResultId] = useState(newResultId);
  const [puzzle, setPuzzle] = useState(() => newPuzzle(kind, difficulty));
  const [values, setValues] = useState(puzzle.givens);
  const [selected, select] = useState(() => puzzle.givens.indexOf(0));
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState('');
  const [noticeTone, setNoticeTone] = useState<'hint'|'success'|'warning'>('hint');
  const [hinted, setHinted] = useState<number[]>([]);
  const { size, clues, givens, cages, solution } = puzzle;
  const valuesComplete = values.every(Boolean);
  const complete = valuesComplete && values.every((_, i) => validCell(puzzle, values, i));
  const gridSize = kind === 'apartman' ? size + 2 : size;
  const stocks = Array.from({ length: size }, (_, i) => i + 1);

  useEffect(() => {
    if (complete) onResult?.({ id: resultId, game: kind, mode: 'puzzle', outcome: 'solved' });
  }, [complete, resultId, kind, onResult]);

  function enter(value: number, index = selected) {
    if (index < 0 || givens[index] || complete) return;
    setValues((previous) => previous.map((entry, i) => i === index ? value : entry));
    setChecked(false);
    setMessage('');
  }

  function restart() {
    setResultId(newResultId());
    const next = newPuzzle(kind, difficulty);
    setPuzzle(next);
    setValues(next.givens);
    select(next.givens.indexOf(0));
    setChecked(false);
    setMessage('');
    setHinted([]);
  }

  function hint() {
    const index = selected >= 0 && !givens[selected] && values[selected] !== solution[selected]
      ? selected : values.findIndex((v, i) => v !== solution[i]);
    if (index < 0) return;
    select(index);
    enter(solution[index], index);
    setHinted((previous) => [...new Set([...previous, index])]);
    setNoticeTone('hint');
    setMessage('Bir hücreye doğru sayı yerleştirildi.');
  }

  return <section className="max-w-2xl space-y-4">
    <p className="text-sm leading-relaxed text-slate-700">{rules[kind]}</p>
    <FullScreenPlay title={puzzleTitles[kind]} playOnly>
      <div className="puzzle-play-surface grid min-w-0 gap-4" data-puzzle-kind={kind} data-grid-size={gridSize}>
        <div className="puzzle-board grid w-full max-w-[540px] rounded-md bg-white" style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }} data-club-board="puzzle" role="group" aria-label="Bulmaca tahtası">
          {Array.from({ length: gridSize * gridSize }, (_, i) => {
            let r = Math.floor(i / gridSize);
            let c = i % gridSize;
            if (kind === 'apartman') {
              if (r === 0 || r === size + 1 || c === 0 || c === size + 1) {
                let clue = 0;
                let side = '';
                if (c > 0 && c <= size && (r === 0 || r === size + 1)) {
                  clue = clues[r === 0 ? 0 : 2][c - 1];
                  side = r === 0 ? 'Üst' : 'Alt';
                }
                if (r > 0 && r <= size && (c === 0 || c === size + 1)) {
                  clue = clues[c === 0 ? 3 : 1][r - 1];
                  side = c === 0 ? 'Sol' : 'Sağ';
                }
                return <span key={i} aria-label={clue ? `${side} ipucu ${clue}` : undefined} className={`grid aspect-square place-items-center text-sm font-bold text-[var(--game-ink)] ${clue ? 'rounded-md bg-sky-50/80' : ''}`}>{clue || ''}</span>;
              }
              r--; c--;
            }
            const index = r * size + c;
            const cage = cages.find(({ cells }) => cells.includes(index));
            const top = kind === 'sudoku' ? r % 3 === 0 : kind === 'apartman' ? r === 0 : Boolean(cage && !cage.cells.includes(index - size));
            const bottom = kind === 'sudoku' ? (r % 3 === 2 || r === size - 1) : kind === 'apartman' ? r === size - 1 : Boolean(r === size - 1 || (cage && !cage.cells.includes(index + size)));
            const left = kind === 'sudoku' ? c % 3 === 0 : kind === 'apartman' ? c === 0 : Boolean(cage && (c === 0 || !cage.cells.includes(index - 1)));
            const right = kind === 'sudoku' ? (c % 3 === 2 || c === size - 1) : kind === 'apartman' ? c === size - 1 : Boolean(c === size - 1 || (cage && !cage.cells.includes(index + 1)));
            const invalid = checked && values[index] && !validCell(puzzle, values, index);
            const cageLabel = cage?.cells[0] === index ? `${cage.goal}${cage.op === '=' ? '' : cage.op}` : '';
            return <button type="button" key={i} aria-pressed={selected === index} aria-label={`${r + 1}. sıra ${c + 1}. sütun${values[index] ? ', ' + values[index] : ', boş'}${cageLabel ? ', işlem ' + cageLabel : ''}${givens[index] ? ', verilen sayı' : ''}`}
              onClick={() => select(index)}
              onKeyDown={(event) => {
                const digit = Number(event.key);
                if (/^[1-9]$/.test(event.key) && digit <= size) { event.preventDefault(); select(index); enter(digit, index); }
                if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); enter(0, index); }
              }}
              className={`relative grid aspect-square min-w-0 place-items-center border border-slate-300 font-bold text-[clamp(0.9rem,4vw,1.5rem)] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-blue-800
                ${cageLabel ? 'pt-2.5 sm:pt-3' : ''}
                ${top ? 'border-t-2 border-t-slate-800' : ''}
                ${bottom ? 'border-b-2 border-b-slate-800' : ''}
                ${left ? 'border-l-2 border-l-slate-800' : ''}
                ${right ? 'border-r-2 border-r-slate-800' : ''}
                ${invalid ? 'bg-red-100 text-red-900' : givens[index] ? 'bg-[var(--game-bg)] text-[var(--game-ink)]' : 'bg-white text-indigo-800'}
                ${selected === index ? 'ring-2 ring-inset ring-blue-600' : ''}`}>
              {cageLabel && <span className="absolute left-1 top-0.5 text-[10px] font-bold leading-none text-slate-800 sm:text-xs">{cageLabel}</span>}
              <span key={values[index]} className={`${values[index] && !givens[index] ? 'game-value-enter ' : ''}${hinted.includes(index) ? 'text-teal-700' : ''}`}>{values[index] || ''}</span>
            </button>;
          })}
        </div>
        <div className="puzzle-controls grid min-w-0 content-start gap-4">
          <div className="puzzle-keypad grid grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))] gap-1.5 sm:flex sm:flex-wrap sm:items-center" role="group" aria-label="Sayı tuşları">
            {stocks.map((n) => <button type="button" key={n} className={`${secondaryButton} w-full px-2.5 sm:w-auto sm:min-w-10`} onClick={() => enter(n)} disabled={complete}>{n}</button>)}
            <button type="button" className={`${secondaryButton} w-full px-3 sm:w-auto sm:min-w-10`} disabled={complete} onClick={() => enter(0)}>Sil</button>
          </div>
          <div className="puzzle-actions grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button type="button" className={`${primaryButton} col-span-2 w-full sm:col-span-1 sm:w-auto`} disabled={complete} onClick={() => {
              setChecked(true);
              const invalid = values.some((v, i) => v && !validCell(puzzle, values, i));
              setNoticeTone(invalid ? 'warning' : 'success');
              setMessage(invalid ? 'Kırmızı hücreleri yeniden kontrol edin.' : 'Şu ana kadar kural ihlali yok. Boş hücreleri doldurmaya devam edin.');
            }}>Kontrol et</button>
            <button type="button" className={`${secondaryButton} w-full sm:w-auto`} disabled={complete} onClick={hint}>Bir ipucu</button>
            <button type="button" className={`${secondaryButton} w-full sm:w-auto`} onClick={restart}>Yeni bulmaca</button>
          </div>
          <GameNotice tone={complete?'award':noticeTone} label={complete?'BULMACA SONU':noticeTone==='success'?'KONTROL':undefined} title={complete?'Bulmacayı tamamladınız!':message}/>
        </div>
      </div>
    </FullScreenPlay>
  </section>;
}

export function RebusDesk({ difficulty, onResult }: { difficulty: Difficulty; onResult?: (result: GameResult) => void }) {
  const [resultId, setResultId] = useState(newResultId);
  const bank = rebuses[difficulty];
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'right' | 'revealed'>('idle');
  const [hintLevel, setHintLevel] = useState(0);
  const item = bank[index];
  const resolved = status === 'right' || status === 'revealed';

  function resolve(outcome: 'solved' | 'revealed') {
    setStatus(outcome === 'solved' ? 'right' : 'revealed');
    onResult?.({ id: resultId, game: 'rebus', mode: 'puzzle', outcome });
  }

  function changeCard(offset: number) {
    setResultId(newResultId());
    setIndex((current) => (current + bank.length + offset) % bank.length);
    setAnswer('');
    setStatus('idle');
    setHintLevel(0);
  }

  return <section className="max-w-2xl space-y-4" aria-label="Resfebe çöz">
    <p className="text-sm text-slate-700">Resmin yönüne, harflere ve işaretlere bakıp saklanan sözcüğü bulun.</p>
    <FullScreenPlay title="Resfebe" playOnly>
      <div className="rebus-play-surface grid min-w-0 gap-4">
        <figure className="rebus-picture flex min-h-44 min-w-0 items-center justify-center overflow-hidden rounded-2xl border border-sky-200 bg-white p-3 sm:min-h-56 sm:p-5">
          <img key={item.id} src={`/games/resfebe/${item.id}.webp`} alt={item.alt} className="game-picture-enter max-h-64 w-full object-contain" />
        </figure>
        <div className="rebus-controls grid min-w-0 content-start gap-3">
          <p className="text-sm font-bold tabular-nums text-[#781e48]" aria-label={`Soru ${index + 1}, toplam ${bank.length}`}>
            {index + 1} / {bank.length}
          </p>
          <form className="rebus-form flex flex-wrap items-center gap-2" onSubmit={(event) => {
            event.preventDefault();
            if (!answer.trim() || resolved) return;
            if (matchesRebusAnswer(item, answer)) resolve('solved');
            else setStatus('wrong');
          }}>
            <input aria-label="Gizli sözcük" maxLength={40} value={answer} disabled={resolved} onChange={(event) => { setAnswer(event.target.value); setStatus('idle'); }}
              placeholder="Yanıtınız" className="min-h-10 min-w-32 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base" />
            <button className={primaryButton} disabled={!answer.trim() || resolved}>Kontrol et</button>
          </form>
          <div className="rebus-actions grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button className={`${secondaryButton} w-full sm:w-auto`} type="button" disabled={resolved || hintLevel >= 2}
              onClick={() => setHintLevel((current) => current + 1)} aria-controls="rebus-hints">
              {hintLevel === 0 ? 'İpucu 1' : 'İpucu 2'}
            </button>
            <button className={`${secondaryButton} w-full sm:w-auto`} type="button" disabled={resolved} onClick={() => resolve('revealed')}>Çözümü göster</button>
            <button className={`${secondaryButton} w-full sm:w-auto`} type="button" onClick={() => changeCard(-1)}>Önceki</button>
            <button className={`${secondaryButton} w-full sm:w-auto`} type="button" onClick={() => changeCard(1)}>Sonraki resfebe</button>
          </div>
          <div id="rebus-hints">
            <GameNotice tone="hint" title={hintLevel>=1?item.hint:undefined} detail={hintLevel>=2?item.approach:undefined}/>
          </div>
          <GameNotice tone={status==='right'?'award':status==='wrong'?'warning':'info'}
            title={status==='wrong'?'Bir daha dene.':resolved?(status==='right'?'Doğru yanıt! ':'Yanıt: ')+item.answer:undefined}
            detail={status==='wrong'?'Görsellerin sırası ve yönü ipucu olabilir.':resolved?item.explanation:undefined}/>
        </div>
      </div>
    </FullScreenPlay>
    {item.page ? <details className="rounded-xl border border-slate-200 p-3 text-xs leading-relaxed text-slate-600">
      <summary className="cursor-pointer font-semibold text-slate-700">Görselin kaynağı ve lisansı</summary>
      <p className="mt-2">{rebusSource.authors} ({rebusSource.year}). {rebusSource.title} Tablo 2, s. {item.page}. Görsel soru alanına göre kırpıldı. İpuçları ve çözüm açıklaması Oyun Kulübü için hazırlandı.</p>
      <div className="mt-1 flex flex-wrap gap-3">
        <a className="font-semibold text-blue-800 underline" href={`${rebusSource.pdf}#page=${item.page}`} target="_blank" rel="noopener noreferrer">Yayımlanan sayfayı aç</a>
        <a className="font-semibold text-blue-800 underline" href={rebusSource.license} target="_blank" rel="noopener noreferrer">CC BY-NC 4.0</a>
      </div>
    </details> : <p className="text-xs text-slate-600">Oyun Kulübü için hazırlanmış özgün resfebe.</p>}
  </section>;
}
