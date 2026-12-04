import { Chess, DEFAULT_POSITION, type Move, type PieceSymbol, type Square } from 'chess.js';

export interface OpeningMatch {
  name: string;
  eco: string;
  plies: number;
}

export interface DetectedTactic {
  kind:
    | 'double-check'
    | 'fork'
    | 'pin'
    | 'skewer'
    | 'discovered-check'
    | 'discovered-attack'
    | 'back-rank-mate'
    | 'castle'
    | 'en-passant'
    | 'promotion';
  label: string;
  detail: string;
}

const openingBook: { eco: string; name: string; line: string[] }[] = [
  { eco: 'C50', name: 'İtalyan Açılışı', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { eco: 'C50', name: 'İtalyan Açılışı (Giuoco Piano)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { eco: 'C53', name: 'İtalyan Açılışı (Klasik Varyant)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'] },
  { eco: 'C55', name: 'İtalyan Açılışı (İki At Savunması)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
  { eco: 'C57', name: 'İtalyan Açılışı (Kızarmış Ciğer Saldırısı)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'] },
  { eco: 'C60', name: 'İspanyol Açılışı (Ruy Lopez)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { eco: 'C70', name: 'İspanyol Açılışı (Morphy Savunması)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'] },
  { eco: 'C65', name: 'İspanyol Açılışı (Berlin Savunması)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'] },
  { eco: 'C44', name: 'İskoç Açılışı', line: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
  { eco: 'C46', name: 'Üç At Açılışı', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3'] },
  { eco: 'C47', name: 'Dört At Açılışı', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'] },
  { eco: 'C42', name: 'Petrov Savunması (Rus Savunması)', line: ['e4', 'e5', 'Nf3', 'Nf6'] },
  { eco: 'C41', name: 'Philidor Savunması', line: ['e4', 'e5', 'Nf3', 'd6'] },
  { eco: 'C40', name: 'Şah Atı Açılışı', line: ['e4', 'e5', 'Nf3'] },
  { eco: 'C23', name: 'Fil Açılışı', line: ['e4', 'e5', 'Bc4'] },
  { eco: 'C20', name: 'Çoban Matı Denemesi', line: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'] },
  { eco: 'C20', name: 'Çoban Matı Denemesi', line: ['e4', 'e5', 'Qh5'] },
  { eco: 'C30', name: 'Şah Gambiti', line: ['e4', 'e5', 'f4'] },
  { eco: 'C25', name: 'Viyana Oyunu', line: ['e4', 'e5', 'Nc3'] },
  { eco: 'C20', name: 'Açık Oyun (1.e4 e5)', line: ['e4', 'e5'] },
  { eco: 'B20', name: 'Sicilya Savunması', line: ['e4', 'c5'] },
  { eco: 'B22', name: 'Sicilya Savunması (Alapin)', line: ['e4', 'c5', 'c3'] },
  { eco: 'B54', name: 'Açık Sicilya Savunması', line: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4'] },
  { eco: 'B32', name: 'Açık Sicilya Savunması', line: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4'] },
  { eco: 'B90', name: 'Sicilya (Najdorf Varyantı)', line: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { eco: 'C00', name: 'Fransız Savunması', line: ['e4', 'e6'] },
  { eco: 'C00', name: 'Fransız Savunması (Ana Hat)', line: ['e4', 'e6', 'd4', 'd5'] },
  { eco: 'B10', name: 'Caro-Kann Savunması', line: ['e4', 'c6'] },
  { eco: 'B12', name: 'Caro-Kann Savunması (Ana Hat)', line: ['e4', 'c6', 'd4', 'd5'] },
  { eco: 'B01', name: 'İskandinav Savunması', line: ['e4', 'd5'] },
  { eco: 'B07', name: 'Pirc Savunması', line: ['e4', 'd6'] },
  { eco: 'B02', name: 'Alekhine Savunması', line: ['e4', 'Nf6'] },
  { eco: 'B00', name: 'Şah Piyonu Açılışı', line: ['e4'] },
  { eco: 'D00', name: 'Vezir Piyonu Açılışı', line: ['d4'] },
  { eco: 'D00', name: 'Kapalı Oyun (1.d4 d5)', line: ['d4', 'd5'] },
  { eco: 'D06', name: 'Vezir Gambiti', line: ['d4', 'd5', 'c4'] },
  { eco: 'D30', name: 'Kabul Edilmemiş Vezir Gambiti', line: ['d4', 'd5', 'c4', 'e6'] },
  { eco: 'D10', name: 'Slav Savunması', line: ['d4', 'd5', 'c4', 'c6'] },
  { eco: 'D20', name: 'Kabul Edilmiş Vezir Gambiti', line: ['d4', 'd5', 'c4', 'dxc4'] },
  { eco: 'D02', name: 'Londra Sistemi', line: ['d4', 'd5', 'Bf4'] },
  { eco: 'D02', name: 'Londra Sistemi', line: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'] },
  { eco: 'A45', name: 'Hint Savunması', line: ['d4', 'Nf6'] },
  { eco: 'A48', name: 'Londra Sistemi', line: ['d4', 'Nf6', 'Bf4'] },
  { eco: 'E60', name: 'Şah Hint Savunması', line: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'] },
  { eco: 'E20', name: 'Nimzo-Hint Savunması', line: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
  { eco: 'E12', name: 'Vezir Hint Savunması', line: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'] },
  { eco: 'A80', name: 'Hollanda Savunması', line: ['d4', 'f5'] },
  { eco: 'A10', name: 'İngiliz Açılışı', line: ['c4'] },
  { eco: 'A04', name: 'Réti Açılışı', line: ['Nf3'] },
  { eco: 'A09', name: 'Réti Açılışı (Ana Hat)', line: ['Nf3', 'd5', 'c4'] },
  { eco: 'A02', name: 'Bird Açılışı', line: ['f4'] },
  { eco: 'A01', name: 'Larsen Açılışı', line: ['b3'] },
];

export function detectChessOpening(sanHistory: string[]): OpeningMatch | null {
  let best: OpeningMatch | null = null;
  for (const entry of openingBook) {
    if (entry.line.length > sanHistory.length) continue;
    let matches = true;
    for (let i = 0; i < entry.line.length; i++) {
      if (sanHistory[i] !== entry.line[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!best || entry.line.length > best.plies)) {
      best = { eco: entry.eco, name: entry.name, plies: entry.line.length };
    }
  }
  return best;
}

const pieceLabel: Record<PieceSymbol, string> = {
  p: 'Piyon',
  n: 'At',
  b: 'Fil',
  r: 'Kale',
  q: 'Vezir',
  k: 'Şah',
};

const pieceValue: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

function toCoord(square: Square): [number, number] {
  return [8 - Number(square[1]), square.charCodeAt(0) - 97];
}

function toSquare(row: number, col: number): Square {
  return `${String.fromCharCode(97 + col)}${8 - row}` as Square;
}

function inBounds(row: number, col: number) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

const orthoDirs: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const diagDirs: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const knightDirs: [number, number][] = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];

type BoardGrid = ReturnType<Chess['board']>;

function attackedSquaresFrom(board: BoardGrid, square: Square, piece: PieceSymbol, color: 'w' | 'b'): Square[] {
  const [r, c] = toCoord(square);
  const targets: Square[] = [];
  if (piece === 'p') {
    const step = color === 'w' ? -1 : 1;
    for (const dc of [-1, 1]) {
      if (inBounds(r + step, c + dc)) targets.push(toSquare(r + step, c + dc));
    }
    return targets;
  }
  if (piece === 'n') {
    for (const [dr, dc] of knightDirs) {
      if (inBounds(r + dr, c + dc)) targets.push(toSquare(r + dr, c + dc));
    }
    return targets;
  }
  if (piece === 'k') {
    for (const [dr, dc] of [...orthoDirs, ...diagDirs]) {
      if (inBounds(r + dr, c + dc)) targets.push(toSquare(r + dr, c + dc));
    }
    return targets;
  }
  const rays = piece === 'r' ? orthoDirs : piece === 'b' ? diagDirs : [...orthoDirs, ...diagDirs];
  for (const [dr, dc] of rays) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      targets.push(toSquare(nr, nc));
      if (board[nr][nc]) break;
      nr += dr;
      nc += dc;
    }
  }
  return targets;
}

function rayAligned(dr: number, dc: number, piece: PieceSymbol) {
  const isOrtho = dr === 0 || dc === 0;
  return piece === 'q' || (piece === 'r' && isOrtho) || (piece === 'b' && !isOrtho);
}

export function detectMoveTactics(position: Chess, lastMove: Move | undefined): DetectedTactic[] {
  if (!lastMove) return [];
  const tactics: DetectedTactic[] = [];
  const board = position.board();
  const moverColor = lastMove.color;
  const enemyColor: 'w' | 'b' = moverColor === 'w' ? 'b' : 'w';
  const movedPiece = position.get(lastMove.to)?.type ?? lastMove.piece;
  const enemyKings = position.findPiece({ color: enemyColor, type: 'k' });
  const enemyKingSq = enemyKings[0];

  if (lastMove.isKingsideCastle()) {
    tactics.push({ kind: 'castle', label: 'Kısa rok', detail: 'Şah güvene alındı ve kale oyuna girdi.' });
  } else if (lastMove.isQueensideCastle()) {
    tactics.push({ kind: 'castle', label: 'Uzun rok', detail: 'Şah güvene alındı ve vezir kanadı kalesi aktifleştirildi.' });
  }
  if (lastMove.isEnPassant()) {
    tactics.push({ kind: 'en-passant', label: 'Geçerek alma', detail: 'İki kare çıkan rakip piyon geçerken alındı.' });
  }
  if (lastMove.promotion) {
    tactics.push({
      kind: 'promotion',
      label: `${pieceLabel[lastMove.promotion]} terfisi`,
      detail: `Piyon son sıraya ulaşıp ${pieceLabel[lastMove.promotion].toLowerCase()} oldu.`,
    });
  }

  // 1. Check / Double check / Back-rank mate
  if (position.isCheckmate() && enemyKingSq) {
    const [kr, kc] = toCoord(enemyKingSq);
    const onBackRank = (enemyColor === 'b' && kr === 0) || (enemyColor === 'w' && kr === 7);
    const frontRow = enemyColor === 'b' ? 1 : 6;
    const blockedByOwnPawns = onBackRank && [-1, 0, 1].every((dc) => {
      if (!inBounds(frontRow, kc + dc)) return true;
      const cell = board[frontRow][kc + dc];
      return cell?.color === enemyColor && cell.type === 'p';
    });
    if (blockedByOwnPawns) {
      tactics.push({
        kind: 'back-rank-mate',
        label: 'Arka sıra matı',
        detail: 'Kendi piyonları şahın kaçış karelerini kapattı.',
      });
    }
  } else if (position.inCheck() && enemyKingSq) {
    const kingAttackers = position.attackers(enemyKingSq, moverColor);
    if (kingAttackers.length >= 2) {
      tactics.push({
        kind: 'double-check',
        label: 'Çifte şah',
        detail: 'İki taş aynı anda rakip şaha saldırıyor.',
      });
    }
  }

  // 2. Discovered check / discovered attack via lastMove.from
  const [fromR, fromC] = toCoord(lastMove.from);
  for (const [dr, dc] of [...orthoDirs, ...diagDirs]) {
    // Look behind lastMove.from for a friendly slider pointing through lastMove.from
    let br = fromR - dr;
    let bc = fromC - dc;
    let slider: { type: PieceSymbol; square: Square } | null = null;
    while (inBounds(br, bc)) {
      const cell = board[br][bc];
      if (cell) {
        if (cell.color === moverColor && rayAligned(dr, dc, cell.type)) {
          slider = { type: cell.type, square: toSquare(br, bc) };
        }
        break;
      }
      br -= dr;
      bc -= dc;
    }
    if (!slider) continue;

    // Look forward past lastMove.from
    let fr = fromR + dr;
    let fc = fromC + dc;
    while (inBounds(fr, fc)) {
      const target = board[fr][fc];
      if (target) {
        if (target.color === enemyColor && toSquare(fr, fc) !== lastMove.to) {
          if (target.type === 'k') {
            if (!tactics.some((t) => t.kind === 'double-check')) {
              tactics.push({
                kind: 'discovered-check',
                label: 'Açılan şah',
                detail: `${pieceLabel[slider.type]} hattı açılarak şah çekti.`,
              });
            }
          } else if (
            pieceValue[target.type] > pieceValue[slider.type] ||
            position.attackers(toSquare(fr, fc), enemyColor).length === 0
          ) {
            tactics.push({
              kind: 'discovered-attack',
              label: 'Açılan saldırı',
              detail: `${pieceLabel[slider.type]} hattı açılarak ${pieceLabel[target.type].toLowerCase()} tehdit edildi.`,
            });
          }
        }
        break;
      }
      fr += dr;
      fc += dc;
    }
  }

  // 3. Fork from lastMove.to
  const attackedSquares = attackedSquaresFrom(board, lastMove.to, movedPiece, moverColor);
  const forkTargets: { type: PieceSymbol; square: Square }[] = [];
  for (const sq of attackedSquares) {
    const [tr, tc] = toCoord(sq);
    const target = board[tr][tc];
    if (!target || target.color !== enemyColor) continue;
    const isMajorOrMinor = target.type !== 'p';
    const undefended = position.attackers(sq, enemyColor).length === 0;
    const profitableTarget = pieceValue[target.type] > pieceValue[movedPiece] || undefended || target.type === 'k';
    if ((isMajorOrMinor && profitableTarget) || (movedPiece === 'p' && isMajorOrMinor)) {
      forkTargets.push({ type: target.type, square: sq });
    }
  }
  if (forkTargets.length >= 2) {
    const names = forkTargets
      .sort((a, b) => pieceValue[b.type] - pieceValue[a.type])
      .slice(0, 2)
      .map((item) => pieceLabel[item.type].toLowerCase());
    tactics.push({
      kind: 'fork',
      label: `${pieceLabel[movedPiece]} çatalı`,
      detail: `Aynı anda ${names[0]} ve ${names[1]} tehdit edildi.`,
    });
  }

  // 4. Pin & Skewer created from lastMove.to (if sliding piece)
  if (movedPiece === 'b' || movedPiece === 'r' || movedPiece === 'q') {
    const [mr, mc] = toCoord(lastMove.to);
    const rays = movedPiece === 'r' ? orthoDirs : movedPiece === 'b' ? diagDirs : [...orthoDirs, ...diagDirs];
    for (const [dr, dc] of rays) {
      let nr = mr + dr;
      let nc = mc + dc;
      let first: { type: PieceSymbol; square: Square } | null = null;
      while (inBounds(nr, nc)) {
        const cell = board[nr][nc];
        if (cell) {
          if (cell.color !== enemyColor) break;
          if (!first) {
            first = { type: cell.type, square: toSquare(nr, nc) };
          } else {
            const second = { type: cell.type, square: toSquare(nr, nc) };
            if (second.type === 'k' || pieceValue[second.type] > pieceValue[first.type]) {
              tactics.push({
                kind: 'pin',
                label: second.type === 'k' ? 'Mutlak açmaz' : 'Açmaz',
                detail: `${pieceLabel[first.type]}, arkasındaki ${pieceLabel[second.type].toLowerCase()} nedeniyle kıpırdayamıyor.`,
              });
            } else if (
              (first.type === 'k' || pieceValue[first.type] >= 5) &&
              pieceValue[first.type] > pieceValue[second.type]
            ) {
              tactics.push({
                kind: 'skewer',
                label: 'Şiş',
                detail: `Öndeki ${pieceLabel[first.type].toLowerCase()} kaçarsa arkadaki ${pieceLabel[second.type].toLowerCase()} düşer.`,
              });
            }
            break;
          }
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return tactics;
}

export interface ChessMatchInsights {
  opening: OpeningMatch | null;
  currentTactics: DetectedTactic[];
  seenTactics: string[];
}

export function analyzeChessMatch(position: Chess, activePly: number): ChessMatchInsights {
  const verbose = position.history({ verbose: true });
  const targetPly = Math.max(0, Math.min(activePly, verbose.length));
  const startingFen = verbose[0]?.before ?? position.fen();
  const opening = startingFen === DEFAULT_POSITION
    ? detectChessOpening(verbose.slice(0, targetPly).map((move) => move.san))
    : null;

  const replay = new Chess(startingFen);
  const seen = new Set<string>();
  let currentTactics: DetectedTactic[] = [];

  for (let i = 0; i < targetPly; i++) {
    const move = verbose[i];
    replay.move({ from: move.from, to: move.to, promotion: move.promotion });
    const detected = detectMoveTactics(replay, move);
    for (const item of detected) seen.add(item.label);
    if (i === targetPly - 1) currentTactics = detected;
  }

  return {
    opening,
    currentTactics,
    seenTactics: [...seen],
  };
}
