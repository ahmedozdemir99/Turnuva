import { useEffect, useState } from 'react';
import { getAuthHeaders } from '../classroom/client';
import type { Action, BoardGame } from './boardGames';
import type { RoomSession, RoomSnapshot } from './roomProtocol';
import type { TimeControl } from './chess/chessClock';

type ObservedRoom = RoomSnapshot & { receivedAt: number };

function latestRoom(current: ObservedRoom | null, incoming: ObservedRoom) {
  if (!current || current.code !== incoming.code) return incoming;
  if (current.moves.length !== incoming.moves.length) return current.moves.length > incoming.moves.length ? current : incoming;
  if (current.ready !== incoming.ready) return current.ready ? current : incoming;
  if (current.clock?.flagged != null && incoming.clock?.flagged == null) return current;
  return (current.serverNow ?? 0) > (incoming.serverNow ?? 0) ? current : incoming;
}

const SESSION_KEY = 'zekalig_room_session';

function savedSession(): RoomSession | null {
  try {
    const value = sessionStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) as RoomSession : null;
  } catch {
    return null;
  }
}

class RoomError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function requestRoom(path: string, token?: string, data?: object, signal?: AbortSignal) {
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (data) headers.set('Content-Type', 'application/json');
  if (data && (path === '' || path.endsWith('/join'))) {
    const classroomToken = getAuthHeaders().Authorization;
    if (classroomToken) headers.set('X-Zekalig-Classroom-Authorization', classroomToken);
  }
  const sentAt = performance.now();
  const response = await fetch('/api/game-rooms' + path, {
    method: data ? 'POST' : 'GET', headers, body: data && JSON.stringify(data), signal, cache: 'no-store',
  });
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new RoomError('Çevrimiçi oda sunucusuna ulaşılamadı.', response.status);
  }
  const result = await response.json();
  if (!response.ok) throw new RoomError(result.error || 'Oda işlemi tamamlanamadı.', response.status);
  const packet = result as { room: RoomSnapshot; token?: string; side?: 0 | 1 };
  return { ...packet, room: { ...packet.room, receivedAt: (sentAt + performance.now()) / 2 } };
}

export function useGameRoom(enabled = true) {
  const [session, setSession] = useState(() => enabled ? savedSession() : null);
  const [room, setRoom] = useState<ObservedRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    try {
      if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch { /* Keep the session in memory for this visit. */ }
  }, [enabled, session]);

  useEffect(() => {
    if (!enabled || !session || ended) return;
    const abort = new AbortController();
    let timer: number | undefined;
    let interval = 1800;
    async function poll() {
      try {
        if (!session || document.hidden) return;
        const { room: updated } = await requestRoom('/' + session.code, session.token, undefined, abort.signal);
        if (abort.signal.aborted) return;
        setConnectionError(null);
        interval = updated.clock && updated.ready ? 650 : 1800;
        setRoom((current) => latestRoom(current, updated));
      } catch (exception) {
        if (abort.signal.aborted) return;
        if (exception instanceof RoomError && [403, 404].includes(exception.status)) {
          setSession(null);
          setRoom(null);
          setError(exception.message);
          abort.abort();
        } else {
          setConnectionError('Oda bağlantısı kesildi. Yeniden bağlanılıyor…');
        }
      } finally {
        if (!abort.signal.aborted) timer = window.setTimeout(poll, interval);
      }
    }
    void poll();
    return () => { abort.abort(); window.clearTimeout(timer); };
  }, [enabled, session, ended]);

  async function connect(game: BoardGame, input?: string, timeControl?: TimeControl) {
    if (!enabled || busy) return;
    setBusy(true);
    setError(null);
    setConnectionError(null);
    try {
      let raw = input?.trim() ?? '';
      if (raw.includes('room=')) {
        try {
          const parsedUrl = new URL(raw, window.location.origin);
          raw = parsedUrl.searchParams.get('room') ?? raw;
        } catch {
          raw = raw.split('room=')[1]?.split('&')[0] ?? raw;
        }
      }
      const code = raw.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
      if (input !== undefined && !/^[A-F0-9]{10}$/.test(code)) {
        throw new Error('10 karakterli oda kodunu girin.');
      }
      const result = await requestRoom(code ? '/' + code + '/join' : '',
        session?.code === code ? session?.token : undefined, code ? {} : { game, ...(game === 'chess' && { timeControl }) });
      if (!result.token || result.side === undefined) throw new Error('Oturum oluşturulamadı.');
      setEnded(false);
      setSession({ code: result.room.code, token: result.token, side: result.side, game: result.room.game });
      setRoom(result.room);
    } catch (exception) {
      setError(exception instanceof Error && !(exception instanceof TypeError)
        ? exception.message : 'Odaya bağlanılamadı. İnternet bağlantınızı kontrol edin.');
    } finally {
      setBusy(false);
    }
  }

  async function play(move: Action) {
    if (!room || !session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await requestRoom('/' + session.code + '/move', session.token, { move, revision: room.moves.length });
      setRoom((current) => latestRoom(current, result.room));
    } catch (exception) {
      setError(exception instanceof RoomError ? exception.message : 'Hamle gönderilemedi. Tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  }

  function leave() {
    setSession(null);
    setRoom(null);
    setError(null);
    setConnectionError(null);
    setEnded(false);
  }

  return { session, room, error, connectionError, busy, connect, play, leave, setEnded };
}
