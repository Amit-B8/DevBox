'use client';

import { useId, useRef, useState } from 'react';

export default function FileDropzone({ accept, multiple = false, disabled = false, label, hint, onFiles }: {
  accept: string; multiple?: boolean; disabled?: boolean; label: string; hint: string; onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const hintId = useId();
  return <div>
    <button type="button" disabled={disabled} onClick={() => input.current?.click()} aria-describedby={hintId}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setOver(false);
        if (!disabled) onFiles(Array.from(event.dataTransfer.files));
      }}
      className={`min-h-36 w-full rounded-xl border-2 border-dashed p-5 text-center disabled:cursor-not-allowed disabled:opacity-50 ${over ? 'border-blue-400 bg-gray-800' : 'border-gray-600 bg-gray-950 hover:border-blue-400'}`}>
      <span className="pointer-events-none block font-semibold">{over ? 'Drop files here' : label}</span>
      <span className="pointer-events-none mt-2 block text-sm text-gray-400">Drag and drop, or click to browse</span>
    </button>
    <input ref={input} type="file" accept={accept} multiple={multiple} disabled={disabled} tabIndex={-1} className="hidden" aria-label={label} onChange={(event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = '';
      if (files.length) onFiles(files);
    }} />
    <p id={hintId} className="mt-2 text-xs leading-relaxed text-gray-400">{hint}</p>
  </div>;
}
