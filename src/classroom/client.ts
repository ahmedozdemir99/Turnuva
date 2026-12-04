import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameResult } from './protocol';

export const newResultId = () => crypto.randomUUID().replaceAll('-', '');

export async function classroomRequest<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api/classroom/' + path, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { cache: 'no-store' });
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('Sınıf sunucusuna ulaşılamadı.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'İşlem tamamlanamadı.');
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
