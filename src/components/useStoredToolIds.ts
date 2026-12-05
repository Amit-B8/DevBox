'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { tools } from '@/data/tools';

export const FAVORITES_KEY = 'devbox-favorite-tools';
export const RECENT_KEY = 'devbox-recent-tools';
const eventName = 'devbox-tool-preferences';
const fallback = new Map<string, string>();
const known = new Set(tools.map((tool) => tool.id));

function snapshot(key: string): string {
  if (fallback.has(key)) return fallback.get(key)!;
  try { return localStorage.getItem(key) ?? '[]'; } catch { return '[]'; }
}
export function readToolIds(key: string) {
  try {
    const parsed: unknown = JSON.parse(snapshot(key));
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is string => typeof id === 'string' && known.has(id)))].slice(0, key === RECENT_KEY ? 6 : tools.length) : [];
  } catch { return []; }
}
export function writeToolIds(key: string, ids: string[]) {
  const value = JSON.stringify([...new Set(ids.filter((id) => known.has(id)))].slice(0, key === RECENT_KEY ? 6 : tools.length));
  let saved = true;
  try { localStorage.setItem(key, value); fallback.delete(key); }
  catch { fallback.set(key, value); saved = false; }
  window.dispatchEvent(new Event(eventName));
  return saved;
}

export function useStoredToolIds(key: string) {
  const subscribe = useCallback((listener: () => void) => {
    const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) { fallback.delete(key); listener(); } };
    window.addEventListener('storage', onStorage);
    window.addEventListener(eventName, listener);
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener(eventName, listener); };
  }, [key]);
  const value = useSyncExternalStore(subscribe, () => snapshot(key), () => '[]');
  const ids = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is string => typeof id === 'string' && known.has(id)))].slice(0, key === RECENT_KEY ? 6 : tools.length) : [];
    } catch { return []; }
  }, [value, key]);
  return [ids, (next: string[]) => writeToolIds(key, next)] as const;
}
