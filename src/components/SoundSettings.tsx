'use client';

import { useState, useSyncExternalStore } from 'react';
import { playUiSound, setSoundsEnabled, soundsEnabled, subscribeToSounds } from '@/lib/ui-sounds';

export default function SoundSettings() {
  const enabled = useSyncExternalStore(subscribeToSounds, soundsEnabled, () => false);
  const [notice, setNotice] = useState('');
  return <div>
    <button type="button" aria-pressed={enabled} title="Optional sounds for favorites, copying, and completed file conversions. Off by default."
      className="min-h-11 rounded-lg border border-gray-700 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800" onClick={() => {
        const next = !soundsEnabled();
        setNotice(setSoundsEnabled(next) ? '' : 'Sound preference applies to this visit only.');
        if (next) void playUiSound();
      }}>Sounds: {enabled ? 'on' : 'off'}</button>
    <p role="status" className="mt-1 text-xs text-gray-400">{notice}</p>
  </div>;
}
