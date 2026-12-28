// These helpers deliberately keep fallback data in the component's current state.
// Accessing window.localStorage itself may throw, not just its methods.
export function readLocalValue(key: string): { ok: boolean; value: string | null } {
  try { return { ok: true, value: window.localStorage.getItem(key) }; }
  catch { return { ok: false, value: null }; }
}

export function writeLocalValue(key: string, value: string): boolean {
  try { window.localStorage.setItem(key, value); return true; }
  catch { return false; }
}

export function removeLocalValue(key: string): boolean {
  try { window.localStorage.removeItem(key); return true; }
  catch { return false; }
}
