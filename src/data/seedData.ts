import type { Tournament } from '../types/tournament.ts';
import {
  advanceSwissRoundInTournament,
  createEliminationBracket,
  createSwissRound,
  recordMatchResultInTournament,
} from '../utils/tournamentEngine.ts';

export const sampleClassroom = '8-A';
export const sampleSchool = 'İTO Şehit Er Zeki Ayvenli İmam Hatip Ortaokulu';
export const sampleSchoolAndClass = `${sampleSchool} · ${sampleClassroom}`;

export function createInitialSeedTournaments(): Tournament[] {
  // 1. Active Swiss Mangala tournament
  const mangalaPlayers = [
    { id: 'm-p1', name: 'Zeynep Kaya', classroom: sampleClassroom, seed: 1 },
    { id: 'm-p2', name: 'Emirhan Demir', classroom: sampleClassroom, seed: 2 },
    { id: 'm-p3', name: 'Defne Yılmaz', classroom: sampleClassroom, seed: 3 },
    { id: 'm-p4', name: 'Kerem Şahin', classroom: sampleClassroom, seed: 4 },
    { id: 'm-p5', name: 'Elif Aydın', classroom: sampleClassroom, seed: 5 },
    { id: 'm-p6', name: 'Arda Çelik', classroom: sampleClassroom, seed: 6 },
    { id: 'm-p7', name: 'Nehir Öztürk', classroom: sampleClassroom, seed: 7 },
    { id: 'm-p8', name: 'Yusuf Arslan', classroom: sampleClassroom, seed: 8 },
  ];

  let mangalaTournament: Tournament = {
    id: 'trn-mangala-6b-2026',
    title: `${sampleClassroom} Sınıfı Bahar Mangala Turnuvası`,
    schoolOrClass: sampleSchoolAndClass,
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

  // 2. Completed single-elimination Chess Cup
  const chessPlayers = [
    { id: 'c-p1', name: 'Mert Karahan', classroom: sampleClassroom, seed: 1 },
    { id: 'c-p2', name: 'Zeynep Kaya', classroom: sampleClassroom, seed: 2 },
    { id: 'c-p3', name: 'Selin Aksoy', classroom: sampleClassroom, seed: 3 },
    { id: 'c-p4', name: 'Burak Yıldız', classroom: sampleClassroom, seed: 4 },
    { id: 'c-p5', name: 'Deniz Koç', classroom: sampleClassroom, seed: 5 },
    { id: 'c-p6', name: 'Ece Polat', classroom: sampleClassroom, seed: 6 },
    { id: 'c-p7', name: 'Emirhan Demir', classroom: sampleClassroom, seed: 7 },
    { id: 'c-p8', name: 'Kaan Tekin', classroom: sampleClassroom, seed: 8 },
  ];

  let chessTournament: Tournament = {
    id: 'trn-satranc-okul-2026',
    title: `${sampleClassroom} Sınıfı Satranç Kupası`,
    schoolOrClass: sampleSchoolAndClass,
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

export function updateLegacySampleSchool(tournament: Tournament): Tournament {
  const legacyMangala = tournament.id === 'trn-mangala-6b-2026'
    && tournament.schoolOrClass === 'Cumhuriyet Ortaokulu · 6-B Sınıfı';
  const legacyChess = tournament.id === 'trn-satranc-okul-2026'
    && tournament.schoolOrClass === 'Okul Geneli Zeka Oyunları Kulübü'
    && tournament.title === 'Cumhuriyet Ortaokulu Satranç Kupası';
  if (!legacyMangala && !legacyChess) return tournament;

  const sample = createInitialSeedTournaments().find(({ id }) => id === tournament.id);
  if (!sample) return tournament;
  const title = legacyMangala && tournament.title !== '6-B Sınıfı Bahar Mangala Turnuvası'
    ? tournament.title : sample.title;
  return {
    ...tournament,
    title,
    schoolOrClass: sampleSchoolAndClass,
    players: tournament.players.map(player => {
      const original = sample.players.find(({ id, name }) => id === player.id && name === player.name);
      const previousClassroom = legacyMangala ? '6-B'
        : ['8-A', '6-B', '7-C', '8-B', '7-A', '6-A', '6-B', '5-C'][(original?.seed ?? 0) - 1];
      return original && player.classroom === previousClassroom ? { ...player, classroom: sampleClassroom } : player;
    }),
  };
}
