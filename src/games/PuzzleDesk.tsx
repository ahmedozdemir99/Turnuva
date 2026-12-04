import { useState } from 'react';
import type { Difficulty } from './boardGames';
import { newPuzzle, normalizeAnswer, rebuses, validCell, type PuzzleKind } from './puzzles';
import { primaryButton, secondaryButton } from './BoardDesk';

const rules: Record<PuzzleKind, string> = {
  sudoku: 'Her satıra, sütuna ve 3 × 3 kutuya 1–9 arasındaki sayıları birer kez yerleştirin.',
  kendoku: 'Her satır ve sütunda sayılar birer kez kullanılmalı. Kesikli çizgiyle ayrılan gruptaki sayılar, köşede verilen işlemin sonucunu vermeli.',
  apartman: 'Sayılar bina yüksekliğini gösterir. Her satır ve sütunda her yükseklik bir kez kullanılır. Kenardaki sayı, o yönden görünen bina sayısıdır. Uzun binalar arkalarındaki kısa binaları örter.',
};

export function PuzzleDesk({ kind, difficulty }: { kind: PuzzleKind; difficulty: Difficulty }) {
  const [puzzle, setPuzzle] = useState(() => newPuzzle(kind, difficulty));
  const [values, setValues] = useState(puzzle.givens);
  const [selected, select] = useState(() => puzzle.givens.indexOf(0));
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState('');
  const [hinted, setHinted] = useState<number[]>([]);
  const { size, clues, givens, cages, solution } = puzzle;
  const valuesComplete = values.every(Boolean);
  const complete = valuesComplete && values.every((_, i) => validCell(puzzle, values, i));
  const gridSize = kind === 'apartman' ? size + 2 : size;
  const stocks = Array.from({ length: size }, (_, i) => i + 1);

  function enter(value: number, index = selected) {
    if (index < 0 || givens[index] || complete) return;
    setValues((previous) => previous.map((entry, i) => i === index ? value : entry));
    setChecked(false);
    setMessage('');
  }

  function restart() {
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
    setMessage('Bir hücreye doğru sayı yerleştirildi.');
  }

  return <section className="max-w-2xl space-y-4">
    <p className="text-sm leading-relaxed text-slate-700">{rules[kind]}</p>
    <div className="grid w-full max-w-[540px] rounded-md bg-white" style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }} aria-label="Bulmaca tahtası">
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
            return <span key={i} aria-label={clue ? `${side} ipucu ${clue}` : undefined} className="grid aspect-square place-items-center text-sm font-bold text-[var(--game-ink)]">{clue || ''}</span>;
          }
          r--; c--;
        }
        const index = r * size + c;
        const cage = cages.find(({ cells }) => cells.includes(index));
        const top = kind === 'sudoku' ? r % 3 === 0 : Boolean(cage && !cage.cells.includes(index - size));
        const left = kind === 'sudoku' ? c % 3 === 0 : Boolean(cage && (c === 0 || !cage.cells.includes(index - 1)));
        const invalid = checked && values[index] && !validCell(puzzle, values, index);
        const cageLabel = cage?.cells[0] === index ? `${cage.goal}${cage.op === '=' ? '' : cage.op}` : '';
        return <button type="button" key={i} aria-pressed={selected === index} aria-label={`${r + 1}. sıra ${c + 1}. sütun${values[index] ? ', ' + values[index] : ', boş'}${cageLabel ? ', işlem ' + cageLabel : ''}${givens[index] ? ', verilen sayı' : ''}`}
          onClick={() => select(index)}
          onKeyDown={(event) => {
            const digit = Number(event.key);
            if (/^[1-9]$/.test(event.key) && digit <= size) { event.preventDefault(); select(index); enter(digit, index); }
            if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); enter(0, index); }
          }}
          className={`relative grid aspect-square min-w-0 place-items-center border-r border-b border-slate-300 font-bold text-[clamp(0.9rem,4vw,1.5rem)] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-blue-800
            ${kind === 'kendoku' ? 'border-dashed' : ''} ${top ? 'border-t-2 border-t-slate-700' : r === 0 ? 'border-t' : ''}
            ${left ? 'border-l-2 border-l-slate-700' : c === 0 ? 'border-l' : ''}
            ${invalid ? 'bg-red-100 text-red-900' : givens[index] ? 'bg-[var(--game-bg)] text-[var(--game-ink)]' : 'bg-white text-indigo-800'}
            ${selected === index ? 'ring-2 ring-inset ring-blue-600' : ''}`}>
          {cageLabel && <span className="absolute left-0.5 top-0.5 text-[10px] leading-tight text-slate-800 sm:text-xs">{cageLabel}</span>}
          <span className={hinted.includes(index) ? 'text-teal-700' : ''}>{values[index] || ''}</span>
        </button>;
      })}
    </div>
    <div className="flex flex-wrap gap-1.5" aria-label="Sayı tuşları">
      {stocks.map((n) => <button type="button" key={n} className={secondaryButton} onClick={() => enter(n)} disabled={complete}>{n}</button>)}
      <button type="button" className={secondaryButton} disabled={complete} onClick={() => enter(0)}>Sil</button>
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={primaryButton} disabled={complete} onClick={() => {
        setChecked(true);
        if (values.some((v, i) => v && !validCell(puzzle, values, i))) setMessage('Kırmızı hücreleri yeniden kontrol edin.');
        else setMessage('Şu ana kadar kural ihlali yok. Boş hücreleri doldurmaya devam edin.');
      }}>Kontrol et</button>
      <button type="button" className={secondaryButton} disabled={complete} onClick={hint}>Bir ipucu</button>
      <button type="button" className={secondaryButton} onClick={restart}>Yeni bulmaca</button>
    </div>
    <p className={complete ? 'font-semibold text-emerald-800' : 'text-sm text-slate-700'} role="status">{complete ? 'Bulmacayı tamamladınız!' : message}</p>
  </section>;
}

export function RebusDesk({ difficulty }: { difficulty: Difficulty }) {
  const bank = rebuses[difficulty];
  const [index, setIndex] = useState(() => Math.floor(Math.random() * bank.length));
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [hint, setHint] = useState(false);
  const item = bank[index];
  return <section className="max-w-xl space-y-4">
    <p className="text-sm text-slate-700">Görsellerin adlarını ve harfleri bir araya getirip gizli sözcüğü bulun.</p>
    <p className="rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-100 to-violet-100 px-4 py-9 text-center text-[clamp(1.35rem,6vw,2.6rem)] font-bold text-fuchsia-950">{item.clue}</p>
    <form className="flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (answer.trim()) setStatus(normalizeAnswer(answer) === normalizeAnswer(item.answer) ? 'right' : 'wrong');
    }}>
      <input aria-label="Gizli sözcük" maxLength={32} value={answer} onChange={(e) => { setAnswer(e.target.value); setStatus('idle'); }}
        placeholder="Yanıtınız" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3" />
      <button className={primaryButton} disabled={!answer.trim() || status === 'right'}>Kontrol et</button>
    </form>
    <div className="flex flex-wrap gap-2">
      <button className={secondaryButton} type="button" onClick={() => setHint(!hint)} aria-expanded={hint}>İpucu</button>
      <button className={secondaryButton} type="button" onClick={() => {
        setIndex((index + 1) % bank.length); setAnswer(''); setStatus('idle'); setHint(false);
      }}>Sonraki resfebe</button>
    </div>
    {hint && <p className="text-sm text-slate-700">{item.hint}</p>}
    <p role="status" className={status === 'right' ? 'font-semibold text-emerald-800' : 'text-sm text-red-800'}>
      {status === 'right' ? 'Doğru yanıt!' : status === 'wrong' ? 'Görselleri bir daha okuyup deneyin.' : ''}
    </p>
  </section>;
}
