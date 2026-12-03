import type {
  GameStatBreakdown,
  GameType,
  Match,
  PlayerCareerStats,
  PlayerEntry,
  PodiumEntry,
  Round,
  ScoringRule,
  StandingRow,
  Tournament,
} from '../types/tournament';

export function getDefaultScoring(gameType: GameType): ScoringRule {
  switch (gameType) {
    case 'satranc':
      return { win: 1, draw: 0.5, loss: 0, allowDraw: true };
    case 'koridor':
      return { win: 1, draw: 0, loss: 0, allowDraw: false };
    case 'mangala':
      return { win: 2, draw: 1, loss: 0, allowDraw: true };
    case 'pentago':
      return { win: 3, draw: 1, loss: 0, allowDraw: true };
    default:
      return { win: 3, draw: 1, loss: 0, allowDraw: true };
  }
}

export function suggestSwissRounds(playerCount: number): number {
  if (playerCount <= 4) return 3;
  if (playerCount <= 8) return 3;
  if (playerCount <= 16) return 4;
  if (playerCount <= 32) return 5;
  return 6;
}

export function getEliminationRoundName(
  roundNumber: number,
  totalRounds: number,
  isThirdPlace = false
): string {
  if (isThirdPlace) return '3.lük Maçı';
  const remaining = totalRounds - roundNumber;
  if (remaining === 0) return 'Final';
  if (remaining === 1) return 'Yarı Final';
  if (remaining === 2) return 'Çeyrek Final';
  return `${roundNumber}. Tur`;
}

function nextPowerOfTwo(n: number): number {
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

/**
 * Generates balanced tournament seeding order for bracket size `size` (power of 2).
 * Example for 8: [1, 8, 4, 5, 2, 7, 3, 6]
 */
function generateBracketSeedOrder(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const nextSize = order.length * 2;
    const expanded: number[] = [];
    for (const seed of order) {
      expanded.push(seed, nextSize + 1 - seed);
    }
    order = expanded;
  }
  return order;
}

export function createEliminationBracket(players: PlayerEntry[]): Round[] {
  const sortedPlayers = [...players].sort((a, b) => a.seed - b.seed);
  const bracketSize = nextPowerOfTwo(Math.max(2, sortedPlayers.length));
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = generateBracketSeedOrder(bracketSize);

  const playerBySeed = new Map<number, PlayerEntry | null>();
  for (let s = 1; s <= bracketSize; s++) {
    playerBySeed.set(s, sortedPlayers[s - 1] ?? null);
  }

  const rounds: Round[] = [];
  const createdAt = new Date().toISOString();

  for (let r = 1; r <= totalRounds; r++) {
    const matchCount = bracketSize / Math.pow(2, r);
    const matches: Match[] = [];

    for (let m = 0; m < matchCount; m++) {
      const matchId = `r${r}-m${m + 1}`;
      let p1: string | null = null;
      let p2: string | null = null;

      if (r === 1) {
        const seed1 = seedOrder[m * 2];
        const seed2 = seedOrder[m * 2 + 1];
        const entry1 = playerBySeed.get(seed1) ?? null;
        const entry2 = playerBySeed.get(seed2) ?? null;
        if (!entry1 && entry2) {
          p1 = entry2.id;
          p2 = null;
        } else {
          p1 = entry1?.id ?? null;
          p2 = entry2?.id ?? null;
        }
      }

      const nextRound = r + 1;
      const nextMatchId = r < totalRounds ? `r${nextRound}-m${Math.floor(m / 2) + 1}` : undefined;
      const nextMatchSlot = r < totalRounds ? ((m % 2 === 0 ? 1 : 2) as 1 | 2) : undefined;

      const isSemiFinal = totalRounds >= 2 && r === totalRounds - 1 && sortedPlayers.length >= 4;
      const loserNextMatchId = isSemiFinal ? `r${totalRounds}-m2` : undefined;
      const loserNextMatchSlot = isSemiFinal ? ((m % 2 === 0 ? 1 : 2) as 1 | 2) : undefined;

      matches.push({
        id: matchId,
        roundNumber: r,
        boardNumber: m + 1,
        player1Id: p1,
        player2Id: p2,
        status: 'pending',
        nextMatchId,
        nextMatchSlot,
        loserNextMatchId,
        loserNextMatchSlot,
      });
    }

    if (r === totalRounds && totalRounds >= 2 && sortedPlayers.length >= 4) {
      matches.push({
        id: `r${totalRounds}-m2`,
        roundNumber: r,
        boardNumber: 2,
        player1Id: null,
        player2Id: null,
        status: 'pending',
        isThirdPlaceMatch: true,
      });
    }

    rounds.push({
      roundNumber: r,
      name: getEliminationRoundName(r, totalRounds),
      matches,
      createdAt,
    });
  }

  // Auto-resolve Round 1 Byes
  const round1 = rounds[0];
  for (const match of round1.matches) {
    if (match.player1Id && !match.player2Id) {
      match.status = 'completed';
      match.result = {
        winnerId: match.player1Id,
        isDraw: false,
        isBye: true,
        recordedAt: createdAt,
      };
      propagateEliminationMatch(rounds, match);
    } else if (!match.player1Id && !match.player2Id) {
      match.status = 'completed';
      match.result = {
        winnerId: null,
        isDraw: false,
        isBye: true,
        recordedAt: createdAt,
      };
    }
  }

  return rounds;
}

function findMatchById(rounds: Round[], matchId?: string): Match | undefined {
  if (!matchId) return undefined;
  for (const r of rounds) {
    const found = r.matches.find((m) => m.id === matchId);
    if (found) return found;
  }
  return undefined;
}

function clearDownstreamMatch(rounds: Round[], match: Match, slot: 1 | 2): void {
  if (slot === 1) match.player1Id = null;
  else match.player2Id = null;

  if (match.status === 'completed') {
    match.status = 'pending';
    match.result = undefined;
    if (match.nextMatchId && match.nextMatchSlot) {
      const next = findMatchById(rounds, match.nextMatchId);
      if (next) clearDownstreamMatch(rounds, next, match.nextMatchSlot);
    }
    if (match.loserNextMatchId && match.loserNextMatchSlot) {
      const loserNext = findMatchById(rounds, match.loserNextMatchId);
      if (loserNext) clearDownstreamMatch(rounds, loserNext, match.loserNextMatchSlot);
    }
  }
}

function propagateEliminationMatch(rounds: Round[], match: Match): void {
  if (!match.result) return;
  const winnerId = match.result.winnerId;
  const loserId =
    winnerId && match.player1Id && match.player2Id
      ? winnerId === match.player1Id
        ? match.player2Id
        : match.player1Id
      : null;

  if (match.nextMatchId && match.nextMatchSlot) {
    const nextMatch = findMatchById(rounds, match.nextMatchId);
    if (nextMatch) {
      const currentSlotVal = match.nextMatchSlot === 1 ? nextMatch.player1Id : nextMatch.player2Id;
      if (currentSlotVal !== winnerId) {
        if (nextMatch.status === 'completed') {
          clearDownstreamMatch(rounds, nextMatch, match.nextMatchSlot);
        }
        if (match.nextMatchSlot === 1) nextMatch.player1Id = winnerId;
        else nextMatch.player2Id = winnerId;
      }
    }
  }

  if (match.loserNextMatchId && match.loserNextMatchSlot) {
    const thirdMatch = findMatchById(rounds, match.loserNextMatchId);
    if (thirdMatch) {
      const currentVal = match.loserNextMatchSlot === 1 ? thirdMatch.player1Id : thirdMatch.player2Id;
      if (currentVal !== loserId) {
        if (thirdMatch.status === 'completed') {
          clearDownstreamMatch(rounds, thirdMatch, match.loserNextMatchSlot);
        }
        if (match.loserNextMatchSlot === 1) thirdMatch.player1Id = loserId;
        else thirdMatch.player2Id = loserId;
      }
    }
  }
}

export function computeStandings(tournament: Tournament): StandingRow[] {
  interface Accumulator {
    played: number;
    wins: number;
    draws: number;
    losses: number;
    byes: number;
    points: number;
    scoreDiff: number;
    whiteCount: number;
    blackCount: number;
    form: ('W' | 'D' | 'L' | 'B')[];
    opponents: { opponentId: string; outcome: 'W' | 'D' | 'L' }[];
    eliminatedInRound?: number;
    headToHead: Map<string, number>; // opponentId -> net result (+1 win, -1 loss, 0 draw)
  }

  const stats = new Map<string, Accumulator>();
  for (const p of tournament.players) {
    stats.set(p.id, {
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      byes: 0,
      points: 0,
      scoreDiff: 0,
      whiteCount: 0,
      blackCount: 0,
      form: [],
      opponents: [],
      headToHead: new Map(),
    });
  }

  const { win, draw, loss } = tournament.scoring;

  for (const round of tournament.rounds) {
    for (const match of round.matches) {
      if (match.status !== 'completed' || !match.result) continue;

      if (match.result.isBye) {
        if (match.player1Id && stats.has(match.player1Id)) {
          const s = stats.get(match.player1Id)!;
          s.byes += 1;
          s.wins += 1;
          s.points += win;
          s.form.push('B');
        }
        continue;
      }

      if (!match.player1Id || !match.player2Id) continue;
      const s1 = stats.get(match.player1Id);
      const s2 = stats.get(match.player2Id);
      if (!s1 || !s2) continue;

      s1.played += 1;
      s2.played += 1;
      s1.whiteCount += 1;
      s2.blackCount += 1;

      if (
        typeof match.result.scoreP1 === 'number' &&
        typeof match.result.scoreP2 === 'number'
      ) {
        s1.scoreDiff += match.result.scoreP1 - match.result.scoreP2;
        s2.scoreDiff += match.result.scoreP2 - match.result.scoreP1;
      }

      if (match.result.isDraw) {
        s1.draws += 1;
        s2.draws += 1;
        s1.points += draw;
        s2.points += draw;
        s1.form.push('D');
        s2.form.push('D');
        s1.opponents.push({ opponentId: match.player2Id, outcome: 'D' });
        s2.opponents.push({ opponentId: match.player1Id, outcome: 'D' });
      } else if (match.result.winnerId === match.player1Id) {
        s1.wins += 1;
        s2.losses += 1;
        s1.points += win;
        s2.points += loss;
        s1.form.push('W');
        s2.form.push('L');
        s1.opponents.push({ opponentId: match.player2Id, outcome: 'W' });
        s2.opponents.push({ opponentId: match.player1Id, outcome: 'L' });
        s1.headToHead.set(
          match.player2Id,
          (s1.headToHead.get(match.player2Id) ?? 0) + 1
        );
        s2.headToHead.set(
          match.player1Id,
          (s2.headToHead.get(match.player1Id) ?? 0) - 1
        );
        if (tournament.format === 'elimination' && !match.isThirdPlaceMatch) {
          s2.eliminatedInRound = round.roundNumber;
        }
      } else if (match.result.winnerId === match.player2Id) {
        s2.wins += 1;
        s1.losses += 1;
        s2.points += win;
        s1.points += loss;
        s2.form.push('W');
        s1.form.push('L');
        s2.opponents.push({ opponentId: match.player1Id, outcome: 'W' });
        s1.opponents.push({ opponentId: match.player2Id, outcome: 'L' });
        s2.headToHead.set(
          match.player1Id,
          (s2.headToHead.get(match.player1Id) ?? 0) + 1
        );
        s1.headToHead.set(
          match.player2Id,
          (s1.headToHead.get(match.player2Id) ?? 0) - 1
        );
        if (tournament.format === 'elimination' && !match.isThirdPlaceMatch) {
          s1.eliminatedInRound = round.roundNumber;
        }
      }
    }
  }

  const rows: StandingRow[] = tournament.players.map((player) => {
    const s = stats.get(player.id)!;
    const oppScores = s.opponents.map((o) => stats.get(o.opponentId)?.points ?? 0);
    const buchholz = oppScores.reduce((acc, v) => acc + v, 0);
    let medianBuchholz = buchholz;
    if (oppScores.length >= 3) {
      const sortedOpp = [...oppScores].sort((a, b) => a - b);
      medianBuchholz = sortedOpp.slice(1, -1).reduce((acc, v) => acc + v, 0);
    } else if (oppScores.length === 2) {
      medianBuchholz = Math.max(...oppScores);
    }

    const sonnebornBerger = s.opponents.reduce((acc, o) => {
      const oppPts = stats.get(o.opponentId)?.points ?? 0;
      if (o.outcome === 'W') return acc + oppPts;
      if (o.outcome === 'D') return acc + oppPts * 0.5;
      return acc;
    }, 0);

    return {
      rank: 0,
      player,
      played: s.played,
      wins: s.wins,
      draws: s.draws,
      losses: s.losses,
      byes: s.byes,
      points: Number(s.points.toFixed(2)),
      buchholz: Number(buchholz.toFixed(2)),
      medianBuchholz: Number(medianBuchholz.toFixed(2)),
      sonnebornBerger: Number(sonnebornBerger.toFixed(2)),
      scoreDiff: s.scoreDiff,
      whiteCount: s.whiteCount,
      blackCount: s.blackCount,
      form: s.form,
    };
  });

  if (tournament.format === 'elimination') {
    const finalRound = tournament.rounds[tournament.rounds.length - 1];
    const finalMatch = finalRound?.matches.find((m) => !m.isThirdPlaceMatch);
    const thirdMatch = finalRound?.matches.find((m) => m.isThirdPlaceMatch);

    const priorityRank = (playerId: string): number => {
      if (finalMatch?.status === 'completed' && finalMatch.result?.winnerId) {
        if (finalMatch.result.winnerId === playerId) return 1;
        if (
          finalMatch.player1Id === playerId ||
          finalMatch.player2Id === playerId
        ) {
          return 2;
        }
      }
      if (thirdMatch?.status === 'completed' && thirdMatch.result?.winnerId) {
        if (thirdMatch.result.winnerId === playerId) return 3;
        if (
          thirdMatch.player1Id === playerId ||
          thirdMatch.player2Id === playerId
        ) {
          return 4;
        }
      }
      const elimRound = stats.get(playerId)?.eliminatedInRound;
      if (elimRound !== undefined) {
        return 100 - elimRound;
      }
      return 5;
    };

    rows.sort((a, b) => {
      const pa = priorityRank(a.player.id);
      const pb = priorityRank(b.player.id);
      if (pa !== pb) return pa - pb;
      if (b.points !== a.points) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
      return a.player.seed - b.player.seed;
    });
  } else {
    rows.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (b.sonnebornBerger !== a.sonnebornBerger) {
        return b.sonnebornBerger - a.sonnebornBerger;
      }
      // Head-to-head tie-breaker when points, Buchholz & SB are tied
      const h2h = stats.get(a.player.id)?.headToHead.get(b.player.id) ?? 0;
      if (h2h !== 0) return -h2h;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
      return a.player.seed - b.player.seed;
    });
  }

  rows.forEach((row, index) => {
    row.rank = index + 1;
  });

  return rows;
}

/**
 * Generates next Swiss round with:
 * - Zero-rematch backtracking solver
 * - Fair White/Black color balance
 * - Automatic unique BAY assignment for odd player counts
 * - Respects withdrawnPlayerIds (skipped from future pairings)
 */
export function createSwissRound(tournament: Tournament): Round {
  const nextRoundNumber = tournament.rounds.length + 1;
  const createdAt = new Date().toISOString();
  const withdrawnSet = new Set(tournament.withdrawnPlayerIds ?? []);

  const opponentsMap = new Map<string, Set<string>>();
  const playedCountMap = new Map<string, Map<string, number>>();
  const byeSet = new Set<string>();
  const colorBalance = new Map<string, number>();
  const lastColor = new Map<string, 'W' | 'B'>();

  for (const p of tournament.players) {
    opponentsMap.set(p.id, new Set());
    playedCountMap.set(p.id, new Map());
    colorBalance.set(p.id, 0);
  }

  for (const round of tournament.rounds) {
    for (const match of round.matches) {
      if (match.result?.isBye && match.player1Id) {
        byeSet.add(match.player1Id);
      } else if (match.player1Id && match.player2Id) {
        opponentsMap.get(match.player1Id)?.add(match.player2Id);
        opponentsMap.get(match.player2Id)?.add(match.player1Id);

        const c12 = playedCountMap.get(match.player1Id)?.get(match.player2Id) ?? 0;
        playedCountMap.get(match.player1Id)?.set(match.player2Id, c12 + 1);
        const c21 = playedCountMap.get(match.player2Id)?.get(match.player1Id) ?? 0;
        playedCountMap.get(match.player2Id)?.set(match.player1Id, c21 + 1);

        colorBalance.set(match.player1Id, (colorBalance.get(match.player1Id) ?? 0) + 1);
        colorBalance.set(match.player2Id, (colorBalance.get(match.player2Id) ?? 0) - 1);
        lastColor.set(match.player1Id, 'W');
        lastColor.set(match.player2Id, 'B');
      }
    }
  }

  let orderedIds: string[];
  if (nextRoundNumber === 1) {
    orderedIds = [...tournament.players]
      .filter((p) => !withdrawnSet.has(p.id))
      .sort((a, b) => a.seed - b.seed)
      .map((p) => p.id);
  } else {
    const standings = computeStandings(tournament);
    orderedIds = standings
      .filter((s) => !withdrawnSet.has(s.player.id))
      .map((s) => s.player.id);
  }

  let byePlayerId: string | null = null;
  const pool = [...orderedIds];

  if (pool.length % 2 === 1) {
    let byeIdx = -1;
    for (let i = pool.length - 1; i >= 0; i--) {
      if (!byeSet.has(pool[i])) {
        byeIdx = i;
        break;
      }
    }
    if (byeIdx === -1) byeIdx = pool.length - 1;
    byePlayerId = pool[byeIdx];
    pool.splice(byeIdx, 1);
  }

  const pairs: [string, string][] = [];

  if (nextRoundNumber === 1) {
    const half = pool.length / 2;
    for (let i = 0; i < half; i++) {
      const a = pool[i];
      const b = pool[i + half];
      if (i % 2 === 0) pairs.push([a, b]);
      else pairs.push([b, a]);
    }
  } else {
    const solvePairs = (
      remaining: string[],
      allowRematchCount: number
    ): [string, string][] | null => {
      if (remaining.length === 0) return [];
      const first = remaining[0];
      const rest = remaining.slice(1);

      const candidates = rest.map((cand, idx) => ({
        id: cand,
        idx,
        rematches: playedCountMap.get(first)?.get(cand) ?? 0,
      }));

      candidates.sort((a, b) => {
        if (a.rematches !== b.rematches) return a.rematches - b.rematches;
        return a.idx - b.idx;
      });

      for (const cand of candidates) {
        if (cand.rematches > allowRematchCount) continue;
        const nextRest = rest.filter((id) => id !== cand.id);
        const subResult = solvePairs(nextRest, allowRematchCount);
        if (subResult !== null) {
          return [[first, cand.id], ...subResult];
        }
      }
      return null;
    };

    const strictPairs = solvePairs(pool, 0);
    const resolvedPairs = strictPairs ?? solvePairs(pool, 1) ?? solvePairs(pool, 5) ?? [];

    for (const [a, b] of resolvedPairs) {
      const balA = colorBalance.get(a) ?? 0;
      const balB = colorBalance.get(b) ?? 0;
      const lastA = lastColor.get(a);
      const lastB = lastColor.get(b);

      let aIsWhite = true;
      if (balA !== balB) {
        aIsWhite = balA < balB;
      } else if (lastA && lastB && lastA !== lastB) {
        aIsWhite = lastA === 'B';
      }
      pairs.push(aIsWhite ? [a, b] : [b, a]);
    }
  }

  const matches: Match[] = pairs.map(([p1, p2], index) => ({
    id: `r${nextRoundNumber}-m${index + 1}`,
    roundNumber: nextRoundNumber,
    boardNumber: index + 1,
    player1Id: p1,
    player2Id: p2,
    status: 'pending',
  }));

  if (byePlayerId) {
    matches.push({
      id: `r${nextRoundNumber}-bye`,
      roundNumber: nextRoundNumber,
      boardNumber: matches.length + 1,
      player1Id: byePlayerId,
      player2Id: null,
      status: 'completed',
      result: {
        winnerId: byePlayerId,
        isDraw: false,
        isBye: true,
        recordedAt: createdAt,
      },
    });
  }

  return {
    roundNumber: nextRoundNumber,
    name: `${nextRoundNumber}. Tur`,
    matches,
    createdAt,
  };
}

function buildPodium(tournament: Tournament): PodiumEntry[] {
  const standings = computeStandings(tournament);
  return standings.slice(0, 3).map((row, idx) => ({
    rank: (idx + 1) as 1 | 2 | 3,
    playerId: row.player.id,
    playerName: row.player.name,
    classroom: row.player.classroom,
    points: row.points,
    wins: row.wins,
    buchholz: row.buchholz,
  }));
}

export function isTournamentReadyToComplete(tournament: Tournament): boolean {
  if (tournament.rounds.length === 0) return false;
  if (tournament.format === 'swiss') {
    if (tournament.rounds.length < tournament.totalRounds) return false;
    const finalRound = tournament.rounds[tournament.rounds.length - 1];
    return finalRound.matches.every((m) => m.status === 'completed');
  } else {
    const finalRound = tournament.rounds[tournament.rounds.length - 1];
    const finalMatch = finalRound.matches.find((m) => !m.isThirdPlaceMatch);
    const thirdMatch = finalRound.matches.find((m) => m.isThirdPlaceMatch);
    const finalDone = finalMatch?.status === 'completed' && Boolean(finalMatch.result?.winnerId);
    const thirdDone =
      !thirdMatch ||
      !thirdMatch.player1Id ||
      !thirdMatch.player2Id ||
      thirdMatch.status === 'completed';
    return Boolean(finalDone && thirdDone);
  }
}

export function recordMatchResultInTournament(
  tournament: Tournament,
  matchId: string,
  input: {
    winnerId: string | null;
    isDraw: boolean;
    scoreP1?: number;
    scoreP2?: number;
  }
): Tournament {
  const cloned: Tournament = JSON.parse(JSON.stringify(tournament));
  const match = findMatchById(cloned.rounds, matchId);
  if (!match) return tournament;

  match.status = 'completed';
  match.result = {
    winnerId: input.isDraw ? null : input.winnerId,
    isDraw: input.isDraw,
    isBye: false,
    scoreP1: input.scoreP1,
    scoreP2: input.scoreP2,
    recordedAt: new Date().toISOString(),
  };

  if (cloned.format === 'elimination') {
    propagateEliminationMatch(cloned.rounds, match);
  }

  if (isTournamentReadyToComplete(cloned)) {
    const podium = buildPodium(cloned);
    cloned.status = 'completed';
    cloned.podium = podium;
    cloned.winnerId = podium[0]?.playerId ?? null;
    cloned.completedAt = cloned.completedAt ?? new Date().toISOString();
  } else {
    cloned.status = 'active';
    cloned.winnerId = null;
    cloned.podium = [];
    cloned.completedAt = undefined;
  }

  return cloned;
}

export function resetMatchResultInTournament(
  tournament: Tournament,
  matchId: string
): Tournament {
  const cloned: Tournament = JSON.parse(JSON.stringify(tournament));
  const match = findMatchById(cloned.rounds, matchId);
  if (!match || match.result?.isBye) return tournament;

  match.status = 'pending';
  match.result = undefined;

  if (cloned.format === 'elimination') {
    if (match.nextMatchId && match.nextMatchSlot) {
      const next = findMatchById(cloned.rounds, match.nextMatchId);
      if (next) clearDownstreamMatch(cloned.rounds, next, match.nextMatchSlot);
    }
    if (match.loserNextMatchId && match.loserNextMatchSlot) {
      const loserNext = findMatchById(cloned.rounds, match.loserNextMatchId);
      if (loserNext) clearDownstreamMatch(cloned.rounds, loserNext, match.loserNextMatchSlot);
    }
  }

  cloned.status = 'active';
  cloned.winnerId = null;
  cloned.podium = [];
  cloned.completedAt = undefined;

  return cloned;
}

export function advanceSwissRoundInTournament(tournament: Tournament): Tournament {
  if (tournament.format !== 'swiss') return tournament;
  if (tournament.rounds.length >= tournament.totalRounds) return tournament;

  const current = tournament.rounds[tournament.rounds.length - 1];
  if (current && !current.matches.every((m) => m.status === 'completed')) {
    return tournament;
  }

  const nextRound = createSwissRound(tournament);
  return {
    ...tournament,
    currentRound: nextRound.roundNumber,
    rounds: [...tournament.rounds, nextRound],
  };
}

export function computeCareerStats(tournaments: Tournament[]): PlayerCareerStats[] {
  const emptyGameBreakdown = (): Record<GameType, GameStatBreakdown> => ({
    mangala: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0 },
    satranc: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0 },
    pentago: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0 },
    koridor: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0 },
    diger: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0 },
  });

  const careerMap = new Map<string, PlayerCareerStats>();
  const normalizeKey = (name: string) => name.trim().toLocaleLowerCase('tr-TR');

  const getOrCreate = (player: PlayerEntry): PlayerCareerStats => {
    const key = normalizeKey(player.name);
    if (!careerMap.has(key)) {
      careerMap.set(key, {
        nameKey: key,
        name: player.name.trim(),
        classroom: player.classroom.trim(),
        tournamentsPlayed: 0,
        championships: 0,
        podiums: 0,
        totalMatches: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        winRate: 0,
        rating: 1000,
        byGame: emptyGameBreakdown(),
        recentTournaments: [],
      });
    }
    const existing = careerMap.get(key)!;
    if (player.classroom.trim()) {
      existing.classroom = player.classroom.trim();
    }
    return existing;
  };

  const chronological = [...tournaments].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  for (const t of chronological) {
    const playerIdToKey = new Map<string, string>();
    const standings = computeStandings(t);

    for (const p of t.players) {
      const career = getOrCreate(p);
      career.tournamentsPlayed += 1;
      playerIdToKey.set(p.id, career.nameKey);
    }

    if (t.status === 'completed') {
      for (const entry of t.podium) {
        const key = normalizeKey(entry.playerName);
        const career = careerMap.get(key);
        if (career) {
          if (entry.rank === 1) {
            career.championships += 1;
            career.byGame[t.gameType].titles += 1;
          }
          if (entry.rank <= 3) {
            career.podiums += 1;
          }
        }
      }
    }

    for (const round of t.rounds) {
      for (const match of round.matches) {
        if (match.status !== 'completed' || !match.result || match.result.isBye) continue;
        if (!match.player1Id || !match.player2Id) continue;

        const key1 = playerIdToKey.get(match.player1Id);
        const key2 = playerIdToKey.get(match.player2Id);
        if (!key1 || !key2) continue;

        const c1 = careerMap.get(key1)!;
        const c2 = careerMap.get(key2)!;

        c1.totalMatches += 1;
        c2.totalMatches += 1;
        c1.byGame[t.gameType].played += 1;
        c2.byGame[t.gameType].played += 1;

        const expected1 = 1 / (1 + Math.pow(10, (c2.rating - c1.rating) / 400));
        const expected2 = 1 - expected1;
        let actual1 = 0.5;

        if (match.result.isDraw) {
          c1.draws += 1;
          c2.draws += 1;
          c1.byGame[t.gameType].draws += 1;
          c2.byGame[t.gameType].draws += 1;
          actual1 = 0.5;
        } else if (match.result.winnerId === match.player1Id) {
          c1.wins += 1;
          c2.losses += 1;
          c1.byGame[t.gameType].wins += 1;
          c2.byGame[t.gameType].losses += 1;
          actual1 = 1;
        } else if (match.result.winnerId === match.player2Id) {
          c2.wins += 1;
          c1.losses += 1;
          c2.byGame[t.gameType].wins += 1;
          c1.byGame[t.gameType].losses += 1;
          actual1 = 0;
        }

        const kFactor = 24;
        c1.rating = Math.round(c1.rating + kFactor * (actual1 - expected1));
        c2.rating = Math.round(c2.rating + kFactor * (1 - actual1 - expected2));
      }
    }

    for (const row of standings) {
      const key = normalizeKey(row.player.name);
      const career = careerMap.get(key);
      if (career) {
        career.recentTournaments.unshift({
          id: t.id,
          title: t.title,
          gameType: t.gameType,
          rank: row.rank,
          points: row.points,
          date: t.completedAt ?? t.createdAt,
          status: t.status,
        });
      }
    }
  }

  const list = Array.from(careerMap.values()).map((c) => ({
    ...c,
    winRate:
      c.totalMatches > 0 ? Math.round((c.wins / c.totalMatches) * 100) : 0,
    recentTournaments: c.recentTournaments.slice(0, 6),
  }));

  list.sort((a, b) => {
    if (b.championships !== a.championships) return b.championships - a.championships;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return b.wins - a.wins;
  });

  return list;
}

export function exportStandingsCsv(tournament: Tournament): string {
  const standings = computeStandings(tournament);
  const header = [
    'Sıra',
    'Öğrenci Adı',
    'Sınıf / Şube',
    'Oynanan',
    'Galibiyet',
    'Beraberlik',
    'Mağlubiyet',
    'BAY',
    'Puan',
    'Buchholz',
    'Sonneborn-Berger',
    'Averaj',
  ].join(';');

  const lines = standings.map((r) =>
    [
      r.rank,
      `"${r.player.name.replace(/"/g, '""')}"`,
      `"${r.player.classroom.replace(/"/g, '""')}"`,
      r.played,
      r.wins,
      r.draws,
      r.losses,
      r.byes,
      r.points.toString().replace('.', ','),
      r.buchholz.toString().replace('.', ','),
      r.sonnebornBerger.toString().replace('.', ','),
      r.scoreDiff,
    ].join(';')
  );

  return '\uFEFF' + [header, ...lines].join('\n');
}

export function exportCareerArchiveCsv(players: PlayerCareerStats[]): string {
  const header = [
    'Sıra',
    'Öğrenci Adı',
    'Sınıf / Şube',
    'Okul Reytingi',
    'Turnuva Sayısı',
    'Şampiyonluk',
    'Kürsü',
    'Toplam Maç',
    'Galibiyet',
    'Beraberlik',
    'Mağlubiyet',
    'Kazanma Oranı (%)',
  ].join(';');

  const lines = players.map((p, idx) =>
    [
      idx + 1,
      `"${p.name.replace(/"/g, '""')}"`,
      `"${p.classroom.replace(/"/g, '""')}"`,
      p.rating,
      p.tournamentsPlayed,
      p.championships,
      p.podiums,
      p.totalMatches,
      p.wins,
      p.draws,
      p.losses,
      p.winRate,
    ].join(';')
  );

  return '\uFEFF' + [header, ...lines].join('\n');
}
