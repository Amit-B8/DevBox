'use client';

import { useSyncExternalStore } from 'react';

const eventName = 'devbox-search-change';
function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener);
  window.addEventListener(eventName, listener);
  return () => { window.removeEventListener('popstate', listener); window.removeEventListener(eventName, listener); };
}
function snapshot() { return (new URLSearchParams(window.location.search).get('q') ?? '').slice(0, 200); }
function update(value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set('q', value.slice(0, 200));
  else url.searchParams.delete('q');
  window.history.replaceState(window.history.state, '', url);
  window.dispatchEvent(new Event(eventName));
}

export function useSearchQuery() {
  const query = useSyncExternalStore(subscribe, snapshot, () => '');
  return [query, update] as const;
}
