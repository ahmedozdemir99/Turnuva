import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameResult } from './protocol';

export const newResultId = () => crypto.randomUUID().replaceAll('-', '');

// Held purely in JS memory (never written to localStorage/sessionStorage) as an
// iframe-resilient fallback alongside the server's HttpOnly Partitioned cookie.
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryAuthToken = token;
}

export function getAuthHeaders(): Record<string, string> {
  return memoryAuthToken ? { Authorization: `Bearer ${memoryAuthToken}` } : {};
}

export async function classroomRequest<T>(path: string, body?: object): Promise<T> {
  const headers: Record<string, string> = {
    ...getAuthHeaders(),
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  };
  const response = await fetch(
    '/api/classroom/' + path,
    body
      ? { method: 'POST', headers, body: JSON.stringify(body), credentials: 'same-origin' }
      : { cache: 'no-store', headers, credentials: 'same-origin' }
  );
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('Sınıf sunucusuna ulaşılamadı.');
  }
  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok) throw new Error((data.error as string) ?? 'İşlem tamamlanamadı.');
  if (typeof data.token === 'string') {
    setAuthToken(data.token);
  }
  if (path === 'logout') {
    setAuthToken(null);
  }
  return data as T;
}

export function useResultOutbox(studentId: string | undefined) {
  const storageKey = 'zekalig-pending-results:' + studentId;
  const [pending] = useState<GameResult[]>(() => {
    if (!studentId) return [];
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  });
  const sending = useRef(false);
  const active = useRef(true);
  const [message, setMessage] = useState('');

  const save = useCallback(() => {
    try {
      if (pending.length) localStorage.setItem(storageKey, JSON.stringify(pending));
      else localStorage.removeItem(storageKey);
    } catch { /* Keep the pending results in this session. */ }
  }, [pending, storageKey]);

  const flush = useCallback(async () => {
    if (!studentId || sending.current || !pending.length) return;
    sending.current = true;
    try {
      while (pending.length && active.current) {
        await classroomRequest('results', { ...pending[0], studentId });
        pending.shift();
        save();
      }
      if (active.current) setMessage('Oyun sonucu öğretmene iletildi.');
    } catch {
      if (active.current) setMessage('Sonuç bekliyor. Bağlantınız olduğunda yeniden deneyebilirsiniz.');
    } finally {
      sending.current = false;
    }
  }, [studentId, pending, save]);

  useEffect(() => {
    active.current = true;
    void flush();
    const retry = () => { void flush(); };
    window.addEventListener('online', retry);
    return () => { active.current = false; window.removeEventListener('online', retry); };
  }, [flush]);

  const report = useCallback((result: GameResult) => {
    if (!studentId || pending.some(({ id }) => id === result.id)) return;
    pending.push(result);
    save();
    void flush();
  }, [studentId, pending, save, flush]);

  return { report, message, flush, hasPending: pending.length > 0 };
}
