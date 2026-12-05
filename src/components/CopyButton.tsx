'use client';

import { useEffect, useRef, useState } from 'react';
import { playUiSound } from '@/lib/ui-sounds';

export default function CopyButton({ text, label = 'Copy result', disabled = false }: { text: string; label?: string; disabled?: boolean }) {
  const [feedback, setFeedback] = useState<{ text: string; failed: boolean } | null>(null);
  const revision = useRef(0);
  useEffect(() => () => { revision.current++; }, []);
  const currentFeedback = feedback?.text === text ? feedback : null;
  return <div className="max-w-full">
    <button type="button" disabled={disabled || !text} className="min-h-11 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-200 hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40" onClick={async () => {
      const token = ++revision.current;
      try {
        await navigator.clipboard.writeText(text);
        if (token === revision.current) { setFeedback({ text, failed: false }); void playUiSound(); }
      } catch {
        if (token === revision.current) setFeedback({ text, failed: true });
      }
    }}>{label}</button>
    <p role="status" className="mt-1 text-xs text-gray-400">{currentFeedback ? currentFeedback.failed ? 'Copy was blocked. Select and copy the text below.' : 'Copied.' : ''}</p>
    {currentFeedback?.failed && <textarea readOnly aria-label={`${label} manually`} value={text} onFocus={(event) => event.target.select()} rows={2} className="mt-2 block w-full rounded border border-gray-600 bg-gray-950 p-2 text-sm" />}
  </div>;
}
