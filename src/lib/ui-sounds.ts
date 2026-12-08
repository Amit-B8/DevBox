const key = 'devbox-ui-sounds';
const eventName = 'devbox-sound-setting';
let sessionSetting: boolean | null = null;
let activeContext: AudioContext | null = null;

export function soundsEnabled() {
  if (typeof window === 'undefined') return false;
  if (sessionSetting !== null) return sessionSetting;
  try { return window.localStorage.getItem(key) === 'on'; } catch { return false; }
}

function stopSound() {
  const context = activeContext;
  activeContext = null;
  if (context && context.state !== 'closed') void context.close().catch(() => {});
}

export function setSoundsEnabled(enabled: boolean) {
  let saved = true;
  try { window.localStorage.setItem(key, enabled ? 'on' : 'off'); sessionSetting = null; }
  catch { sessionSetting = enabled; saved = false; }
  if (!enabled) stopSound();
  window.dispatchEvent(new Event(eventName));
  return saved;
}

export function subscribeToSounds(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      sessionSetting = null;
      if (!soundsEnabled()) stopSound();
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(eventName, listener);
  return () => { window.removeEventListener('storage', onStorage); window.removeEventListener(eventName, listener); };
}

// Quiet, short feedback; no files to download and no audio until the user opts in.
export async function playUiSound(kind: 'action' | 'success' = 'action') {
  if (!soundsEnabled() || document.visibilityState !== 'visible' || activeContext || typeof window.AudioContext !== 'function') return;
  let context: AudioContext | null = null;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const cleanup = () => {
    clearTimeout(timeout);
    if (context && context.state !== 'closed') void context.close().catch(() => {});
    if (activeContext === context) activeContext = null;
  };
  try {
    context = new window.AudioContext();
    activeContext = context;
    // Some browsers block playback; never leave a pending audio context around.
    timeout = setTimeout(cleanup, 1000);
    await context.resume();
    if (!soundsEnabled() || context.state !== 'running' || document.visibilityState !== 'visible') { cleanup(); return; }
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(kind === 'success' ? 660 : 480, now);
    if (kind === 'success') oscillator.frequency.setValueAtTime(880, now + 0.07);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.025, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = cleanup;
    oscillator.start(now);
    oscillator.stop(now + 0.17);
  } catch { cleanup(); }
}
