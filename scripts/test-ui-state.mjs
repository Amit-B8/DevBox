// Mocked storage/audio checks, not real browser or listening tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(relative, globals) {
  const source = fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, Event, setTimeout, clearTimeout, ...globals });
  return exports;
}

const data = new Map();
let blocked = false;
const localStorage = {
  getItem(key) { if (blocked) throw new Error('Storage unavailable'); return data.get(key) ?? null; },
  setItem(key, value) { if (blocked) throw new Error('Storage unavailable'); data.set(key, value); },
};
const events = new EventTarget();
const window = {
  localStorage,
  addEventListener: (...args) => events.addEventListener(...args),
  removeEventListener: (...args) => events.removeEventListener(...args),
  dispatchEvent: (...args) => events.dispatchEvent(...args),
};
const tools = Array.from({ length: 10 }, (_, index) => ({ id: `tool-${index}` }));
const preferences = load('../src/components/useStoredToolIds.ts', {
  window, localStorage,
  require: (name) => name === '@/data/tools' ? { tools } : {},
});
data.set(preferences.FAVORITES_KEY, 'not valid JSON');
assert.deepEqual([...preferences.readToolIds(preferences.FAVORITES_KEY)], []);
data.set(preferences.FAVORITES_KEY, JSON.stringify(['tool-1', 'unknown', 'tool-1', null, 5, 'tool-2']));
assert.deepEqual([...preferences.readToolIds(preferences.FAVORITES_KEY)], ['tool-1', 'tool-2']);
assert.equal(preferences.writeToolIds(preferences.RECENT_KEY, tools.map((tool) => tool.id)), true);
assert.equal(preferences.readToolIds(preferences.RECENT_KEY).length, 6);
preferences.writeToolIds(preferences.RECENT_KEY, ['tool-3', ...preferences.readToolIds(preferences.RECENT_KEY)]);
assert.equal(preferences.readToolIds(preferences.RECENT_KEY)[0], 'tool-3');
assert.equal(preferences.readToolIds(preferences.RECENT_KEY).length, 6);
blocked = true;
assert.equal(preferences.writeToolIds(preferences.FAVORITES_KEY, ['tool-5']), false);
assert.deepEqual([...preferences.readToolIds(preferences.FAVORITES_KEY)], ['tool-5']);
blocked = false;
assert.equal(preferences.writeToolIds(preferences.FAVORITES_KEY, []), true);
assert.deepEqual([...preferences.readToolIds(preferences.FAVORITES_KEY)], []);
console.log('Preference checks passed: invalid storage, unknown IDs, deduplication, recency limit and session fallback.');

let created = 0;
let closed = 0;
let started = 0;
let resumeLater;
let delayResume = false;
class MockAudioContext {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  constructor() { created++; }
  resume() {
    if (delayResume) return new Promise((resolve) => { resumeLater = resolve; });
    this.state = 'running';
    return Promise.resolve();
  }
  close() { this.state = 'closed'; closed++; return Promise.resolve(); }
  createOscillator() {
    return { frequency: { setValueAtTime() {} }, connect() {}, start() { started++; }, stop() { this.onended?.(); }, onended: null };
  }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
}
window.AudioContext = MockAudioContext;
const document = { visibilityState: 'visible' };
const sound = load('../src/lib/ui-sounds.ts', { window, document });
assert.equal(sound.soundsEnabled(), false);
await sound.playUiSound();
assert.equal(created, 0);
assert.equal(sound.setSoundsEnabled(true), true);
await sound.playUiSound('success');
assert.equal(created, 1);
assert.equal(started, 1);
assert.equal(closed, 1);
document.visibilityState = 'hidden';
await sound.playUiSound();
assert.equal(created, 1);
document.visibilityState = 'visible';
delayResume = true;
const pending = sound.playUiSound();
sound.setSoundsEnabled(false);
resumeLater();
await pending;
assert.equal(started, 1, 'Disabling sound must stop pending playback');
assert.equal(closed, 2);
blocked = true;
assert.equal(sound.setSoundsEnabled(true), false);
assert.equal(sound.soundsEnabled(), true);
window.AudioContext = class { constructor() { throw new Error('Audio unavailable'); } };
await sound.playUiSound();
sound.setSoundsEnabled(false);
assert.equal(sound.soundsEnabled(), false);
console.log('Sound checks passed: default off, hidden tabs, cleanup, cancelling playback, blocked storage and unavailable audio.');
