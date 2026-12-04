import type { Chess, Color, Move, PieceSymbol } from 'chess.js';
import type { Difficulty } from '../boardGames.ts';

const material: Record<PieceSymbol, number> = { p: 100, n: 320, b: 335, r: 500, q: 930, k: 0 };
const mate = 100_000;
const deadlineReached = Symbol('chess search deadline');

const levels = {
  easy: { depth: 1, captureDepth: 0, time: 100 },
  normal: { depth: 3, captureDepth: 2, time: 480 },
  hard: { depth: 5, captureDepth: 4, time: 1750 },
} satisfies Record<Difficulty, { depth: number; captureDepth: number; time: number }>;

function positionScore(game: Chess) {
  const pieces = game.board().flat();
  const friends: Record<Color, number[]> = { w: Array(8).fill(0), b: Array(8).fill(0) };
  let phase = 0;
  for (let i = 0; i < 64; i++) {
    const piece = pieces[i];
    if (!piece) continue;
    if (piece.type === 'p') friends[piece.color][i % 8]++;
    else phase += material[piece.type];
  }
  const endgame = phase < 2000;
  const bishops = { w: 0, b: 0 };
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const piece = pieces[i];
    if (!piece) continue;
    const { type, color } = piece;
    const rank = Math.floor(i / 8);
    const file = i % 8;
    const advance = color === 'w' ? 6 - rank : rank - 1;
    const central = 7 - Math.abs(rank - 3.5) - Math.abs(file - 3.5);
    const home = color === 'w' ? 7 : 0;
    const ownPawns = friends[color];
    let bonus = 0;
    switch (type) {
      case 'p':
        bonus = advance * (endgame ? 11 : 6) + central * 3;
        if (ownPawns[file] > 1) bonus -= 11;
        if (!ownPawns[file - 1] && !ownPawns[file + 1]) bonus -= 9;
        break;
      case 'n': bonus = central * 13 + (rank === home ? -12 : 0); break;
      case 'b': bonus = central * 7 + (rank === home ? -9 : 0); bishops[color]++; break;
      case 'r':
        bonus = !ownPawns[file] ? 15 : 0;
        if (advance === 5) bonus += 15;
        break;
      case 'q': bonus = endgame ? central * 5 : central * 2 - Math.max(0, advance - 1) * 4; break;
      case 'k': {
        if (endgame) {
          bonus = central * 13;
        } else {
          bonus = -central * 9 + (rank === home && (file <= 2 || file >= 6) ? 33 : 0);
          const shieldRank = rank + (color === 'w' ? -1 : 1);
          for (let nearby = Math.max(0, file - 1); nearby <= Math.min(7, file + 1); nearby++) {
            const shield = pieces[shieldRank * 8 + nearby];
            if (shield?.type === 'p' && shield.color === color) bonus += 8;
          }
        }
        break;
      }
    }
    score += (material[type] + bonus) * (color === 'w' ? 1 : -1);
  }
  if (bishops.w >= 2) score += 27;
  if (bishops.b >= 2) score -= 27;
  return score * (game.turn() === 'w' ? 1 : -1);
}

const tactical = (san: string) => san.includes('x') || san.includes('=');

function order(san: string) {
  if (san.endsWith('#')) return 1000;
  return (tactical(san) ? 120 : 0) + (san.endsWith('+') ? 45 : 0) +
    (san.startsWith('O-') ? 28 : 0) + (san.includes('=Q') ? 50 : 0);
}

function rootOrder(move: Move) {
  return order(move.san) + (move.captured ? material[move.captured] / 4 - material[move.piece] / 20 : 0);
}

const uci = (move: Move) => move.from + move.to + (move.promotion ?? '');

export function searchChess(position: Chess, difficulty: Difficulty, timeLimit?: number, random = Math.random) {
  const profile = levels[difficulty];
  const stopAt = performance.now() + (timeLimit ?? profile.time);
  const root = position.moves({ verbose: true }).sort((a, b) => rootOrder(b) - rootOrder(a));
  if (position.isGameOver() || root.length === 0) return { move: undefined, depth: 0, nodes: 0 };
  if (root.length === 1) return { move: uci(root[0]), depth: 0, nodes: 0 };

  let nodes = 0;

  function search(depth: number, ply: number, alpha: number, beta: number, extensions: number): number {
    nodes++;
    if (performance.now() >= stopAt) throw deadlineReached;
    const checked = position.inCheck();
    const quiet = depth <= 0;
    if (position.isDrawByFiftyMoves() || position.isThreefoldRepetition() || position.isInsufficientMaterial()) return 0;
    if (quiet && !checked) {
      const standing = positionScore(position);
      if (standing >= beta || extensions === 0) return standing;
      alpha = Math.max(alpha, standing);
    }

    const legal = position.moves().sort((a, b) => order(b) - order(a));
    if (!legal.length) return checked ? -mate + ply : 0;
    if (quiet && extensions === 0) return positionScore(position);
    const candidates = quiet && !checked ? legal.filter(tactical) : legal;
    for (const san of candidates) {
      position.move(san, { strict: true });
      let value: number;
      try {
        value = -search(depth - 1, ply + 1, -beta, -alpha, quiet ? extensions - 1 : extensions);
      } finally {
        position.undo();
      }
      if (value >= beta) return value;
      alpha = Math.max(alpha, value);
    }
    return alpha;
  }

  let preferred = root[0];
  let depthReached = 0;
  let previousScores = new Map<Move, number>();
  try {
    for (let depth = 1; depth <= profile.depth; depth++) {
      let bestScore = -Infinity;
      let best = preferred;
      const scores = new Map<Move, number>();
      const candidates = root.slice().sort((a, b) =>
        (previousScores.get(b) ?? rootOrder(b)) - (previousScores.get(a) ?? rootOrder(a)));
      for (const move of candidates) {
        position.move(move.san, { strict: true });
        let score: number;
        try {
          score = -search(depth - 1, 1, -Infinity, difficulty === 'easy' ? Infinity : -bestScore, profile.captureDepth);
        } finally {
          position.undo();
        }
        scores.set(move, score);
        if (score > bestScore) { bestScore = score; best = move; }
      }
      if (difficulty === 'easy' && bestScore < mate - 100) {
        const reasonable = candidates.filter((move) => scores.get(move)! >= bestScore - 155).slice(0, 7);
        best = reasonable[Math.floor(random() * reasonable.length)] ?? best;
      }
      preferred = best;
      previousScores = scores;
      depthReached = depth;
      if (Math.abs(bestScore) >= mate - 100) break;
    }
  } catch (error) {
    if (error !== deadlineReached) throw error;
  }
  return { move: uci(preferred), depth: depthReached, nodes };
}
