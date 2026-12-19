'use client';

import { useEffect, useRef } from 'react';
import { button } from './styles';

export default function ScanClearDialog({ count, onConfirm, onCancel }: { count: number; onConfirm: () => void; onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);
  return <dialog ref={dialog} aria-labelledby="scan-clear-title" aria-describedby="scan-clear-description"
    onCancel={(event) => { event.preventDefault(); onCancel(); }}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-gray-700 bg-gray-900 p-5 text-white shadow-2xl backdrop:bg-black/70">
    <h2 id="scan-clear-title" className="text-lg font-semibold">Clear all pages?</h2>
    <p id="scan-clear-description" className="mt-2 text-sm text-gray-300">This removes {count} {count === 1 ? 'page' : 'pages'} and the generated PDF from this tab. This cannot be undone.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <button type="button" autoFocus className={button} onClick={onCancel}>No, keep pages</button>
      <button type="button" className={`${button} border-red-500 bg-red-900 hover:bg-red-800`} onClick={onConfirm}>Yes, clear pages</button>
    </div>
  </dialog>;
}
