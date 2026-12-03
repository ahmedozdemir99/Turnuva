import type { Tournament } from '../types/tournament';
import {
  advanceSwissRoundInTournament,
  createEliminationBracket,
  createSwissRound,
  recordMatchResultInTournament,
} from '../utils/tournamentEngine';

export function createInitialSeedTournaments(): Tournament[] {
  // 1. Active Swiss Mangala Tournament (6-B Sınıfı Bahar Mangala Turnuvası)
  const mangalaPlayers = [
    { id: 'm-p1', name: 'Zeynep Kaya', classroom: '6-B', seed: 1 },
    { id: 'm-p2', name: 'Emirhan Demir', classroom: '6-B', seed: 2 },
    { id: 'm-p3', name: 'Defne Yılmaz', classroom: '6-B', seed: 3 },
    { id: 'm-p4', name: 'Kerem Şahin', classroom: '6-B', seed: 4 },
    { id: 'm-p5', name: 'Elif Aydın', classroom: '6-B', seed: 5 },
    { id: 'm-p6', name: 'Arda Çelik', classroom: '6-B', seed: 6 },
    { id: 'm-p7', name: 'Nehir Öztürk', classroom: '6-B', seed: 7 },
    { id: 'm-p8', name: 'Yusuf Arslan', classroom: '6-B', seed: 8 },
  ];

  let mangalaTournament: Tournament = {
    id: 'trn-mangala-6b-2026',
    title: '6-B Sınıfı Bahar Mangala Turnuvası',
    schoolOrClass: 'Cumhuriyet Ortaokulu · 6-B Sınıfı',
    gameType: 'mangala',
    format: 'swiss',
    status: 'active',
    totalRounds: 3,
    currentRound: 1,
    scoring: { win: 2, draw: 1, loss: 0, allowDraw: true },
    players: mangalaPlayers,
    rounds: [],
    winnerId: null,
    podium: [],
    createdAt: '2026-12-01T09:00:00.000Z',
  };

  mangalaTournament.rounds = [createSwissRound(mangalaTournament)];
  // Record Round 1 results
  mangalaTournament = recordMatchResultInTournament(mangalaTournament, 'r1-m1', {
    winnerId: 'm-p1',
    isDraw: false,
    scoreP1: 29,
    scoreP2: 19,
  });
  mangalaTournament = recordMatchResultInTournament(mangalaTournament, 'r1-m2', {
    winnerId: 'm-p2',
    isDraw: false,
    scoreP1: 27,
    scoreP2: 21,
  });
  mangalaTournament = recordMatchResultInTournament(mangalaTournament, 'r1-m3', {
    winnerId: null,
    isDraw: true,
    scoreP1: 24,
    scoreP2: 24,
  });
  mangalaTournament = recordMatchResultInTournament(mangalaTournament, 'r1-m4', {
    winnerId: 'm-p4',
    isDraw: false,
    scoreP1: 26,
    scoreP2: 22,
  });

  // Advance to Round 2 and score 2 boards, leaving 2 boards live for classroom entry
  mangalaTournament = advanceSwissRoundInTournament(mangalaTournament);
  mangalaTournament = recordMatchResultInTournament(mangalaTournament, 'r2-m1', {
    winnerId: 'm-p1',
    isDraw: false,
    scoreP1: 30,
    scoreP2: 18,
  });
  mangalaTournament = recordMatchResultInTournament(mangalaTournament, 'r2-m2', {
    winnerId: 'm-p4',
    isDraw: false,
    scoreP1: 25,
    scoreP2: 23,
  });

  // 2. Completed Single Elimination Chess Cup (Okul Geneli Satranç Kupası)
  const chessPlayers = [
    { id: 'c-p1', name: 'Mert Karahan', classroom: '8-A', seed: 1 },
    { id: 'c-p2', name: 'Zeynep Kaya', classroom: '6-B', seed: 2 },
    { id: 'c-p3', name: 'Selin Aksoy', classroom: '7-C', seed: 3 },
    { id: 'c-p4', name: 'Burak Yıldız', classroom: '8-B', seed: 4 },
    { id: 'c-p5', name: 'Deniz Koç', classroom: '7-A', seed: 5 },
    { id: 'c-p6', name: 'Ece Polat', classroom: '6-A', seed: 6 },
    { id: 'c-p7', name: 'Emirhan Demir', classroom: '6-B', seed: 7 },
    { id: 'c-p8', name: 'Kaan Tekin', classroom: '5-C', seed: 8 },
  ];

  let chessTournament: Tournament = {
    id: 'trn-satranc-okul-2026',
    title: 'Cumhuriyet Ortaokulu Satranç Kupası',
    schoolOrClass: 'Okul Geneli Zeka Oyunları Kulübü',
    gameType: 'satranc',
    format: 'elimination',
    status: 'active',
    totalRounds: 3,
    currentRound: 3,
    scoring: { win: 1, draw: 0.5, loss: 0, allowDraw: false },
    players: chessPlayers,
    rounds: createEliminationBracket(chessPlayers),
    winnerId: null,
    podium: [],
    createdAt: '2026-11-24T10:30:00.000Z',
  };

  // Quarter-finals
  chessTournament = recordMatchResultInTournament(chessTournament, 'r1-m1', {
    winnerId: 'c-p1',
    isDraw: false,
  });
  chessTournament = recordMatchResultInTournament(chessTournament, 'r1-m2', {
    winnerId: 'c-p4',
    isDraw: false,
  });
  chessTournament = recordMatchResultInTournament(chessTournament, 'r1-m3', {
    winnerId: 'c-p2',
    isDraw: false,
  });
  chessTournament = recordMatchResultInTournament(chessTournament, 'r1-m4', {
    winnerId: 'c-p3',
    isDraw: false,
  });
  // Semi-finals
  chessTournament = recordMatchResultInTournament(chessTournament, 'r2-m1', {
    winnerId: 'c-p1',
    isDraw: false,
  });
  chessTournament = recordMatchResultInTournament(chessTournament, 'r2-m2', {
    winnerId: 'c-p2',
    isDraw: false,
  });
  // 3rd Place & Final
  chessTournament = recordMatchResultInTournament(chessTournament, 'r3-m2', {
    winnerId: 'c-p3',
    isDraw: false,
  });
  chessTournament = recordMatchResultInTournament(chessTournament, 'r3-m1', {
    winnerId: 'c-p2',
    isDraw: false,
  });

  return [mangalaTournament, chessTournament];
}
