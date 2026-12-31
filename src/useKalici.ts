import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

/** Sayfa yenilenince son açık menü ve sayfada kalınsın diye durumu cihazda saklar. */
export function useKalici<T>(key: string, initial: T | (() => T), options: { allowed?: readonly T[]; urlParams?: string[] } = {}): [T, Dispatch<SetStateAction<T>>] {
  const storageKey = `son-yer:${key}`;
  const [value, setValue] = useState<T>(() => {
    const fallback = () => (typeof initial === 'function' ? (initial as () => T)() : initial);
    try {
      // Kısayol veya davet bağlantısıyla açılışta adres önceliklidir; yenilemede son yer geçerlidir.
      const reloaded = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
      const query = new URLSearchParams(window.location.search);
      if (!reloaded && options.urlParams?.some((name) => query.has(name))) return fallback();
      const raw = window.localStorage.getItem(storageKey);
      if (raw !== null) {
        const saved = JSON.parse(raw) as T;
        if (!options.allowed || options.allowed.includes(saved)) return saved;
      }
    } catch {
      // Depolama kapalıysa varsayılan görünüm açılır.
    }
    return fallback();
  });
  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* yok say */ }
  }, [storageKey, value]);
  return [value, setValue];
}
