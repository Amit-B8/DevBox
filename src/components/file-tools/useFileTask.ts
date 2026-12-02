'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Cancelling/resetting also invalidates pending reads so old results cannot reappear.
export function useFileTask() {
  const generation = useRef(0);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => () => { generation.current++; running.current = false; }, []);
  const current = useCallback((token: number) => generation.current === token, []);
  function begin(message: string) {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    setError('');
    setStatus(message);
    return ++generation.current;
  }
  function finish(token: number) {
    if (current(token)) { running.current = false; setBusy(false); }
  }
  function reset() {
    generation.current++;
    running.current = false;
    setBusy(false);
    setError('');
    setStatus('');
  }
  return { busy, error, status, setError, setStatus, begin, finish, current, reset };
}

export function useObjectUrls() {
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const owned = urls.current;
    return () => { owned.forEach((url) => URL.revokeObjectURL(url)); owned.clear(); };
  }, []);
  function create(blob: Blob) { const url = URL.createObjectURL(blob); urls.current.add(url); return url; }
  function revoke(url?: string) { if (url) { URL.revokeObjectURL(url); urls.current.delete(url); } }
  function clear() { urls.current.forEach((url) => URL.revokeObjectURL(url)); urls.current.clear(); }
  return { create, revoke, clear };
}
