'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowUp, ArrowDown, GripVertical, Trash2 } from 'lucide-react';
import { button } from './styles';

export default function ScanPageList({ pages, disabled, onEdit, onRetake, onRemove, onMove }: {
  pages: { id: number; preview: string }[]; disabled: boolean;
  onEdit: (id: number) => void; onRetake: (id: number) => void; onRemove: (id: number) => void; onMove: (from: number, to: number) => void;
}) {
  const dragged = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  return <div className="mt-5">
    <h2 className="text-lg font-semibold">Pages ({pages.length} / 20)</h2>
    <p className="mt-1 text-xs text-gray-400">PDF order: left to right, then down. Tap a page to preview or edit.</p>
    <ol aria-label="Scanned pages in PDF order" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {pages.map((page, index) => <li key={page.id} aria-label={`Page ${index + 1}`} data-scan-id={page.id}
        onDragOver={(event) => {
          if (disabled || dragged.current === null) return;
          event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setOver(page.id);
        }}
        onDrop={(event) => {
          if (disabled || dragged.current === null) return;
          event.preventDefault();
          const from = pages.findIndex((item) => item.id === dragged.current);
          if (from >= 0 && from !== index) onMove(from, index);
          dragged.current = null; setOver(null);
        }}
        className={`min-w-0 rounded-xl border bg-gray-950 p-2 ${over === page.id ? 'border-blue-400 ring-1 ring-blue-400' : 'border-gray-700'}`}>
        <div className="flex items-center justify-between gap-1">
          <span className="pl-1 text-sm font-medium">Page {index + 1}</span>
          <button type="button" className={`${button} !px-3`} disabled={disabled} aria-label={`Remove page ${index + 1}`} onClick={() => onRemove(page.id)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <button id={`scan-edit-${page.id}`} type="button" className="my-2 block w-full rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:opacity-50"
          disabled={disabled} aria-label={`Edit page ${index + 1}`} onClick={() => onEdit(page.id)}>
          <Image unoptimized src={page.preview} alt={`Preview of page ${index + 1}`} width={140} height={160} className="h-32 w-full rounded bg-gray-800 object-contain" />
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={`${button} !px-1`} disabled={disabled} aria-label={`Preview page ${index + 1}`} onClick={() => onEdit(page.id)}>Edit</button>
          <button type="button" className={`${button} !px-1`} disabled={disabled} aria-label={`Retake page ${index + 1}`} onClick={() => onRetake(page.id)}>Retake</button>
          <button type="button" className={`${button} gap-1 !px-1`} disabled={disabled || index === 0} aria-label={`Move page ${index + 1} up`} onClick={() => onMove(index, index - 1)}>
            <ArrowUp className="h-4 w-4" aria-hidden="true" /><span className="text-xs">Up</span>
          </button>
          <button type="button" className={`${button} gap-1 !px-1`} disabled={disabled || index === pages.length - 1} aria-label={`Move page ${index + 1} down`} onClick={() => onMove(index, index + 1)}>
            <ArrowDown className="h-4 w-4" aria-hidden="true" /><span className="text-xs">Down</span>
          </button>
        </div>
        <button type="button" draggable={!disabled} disabled={disabled} aria-label={`Drag page ${index + 1} to reorder`} title="Drag onto another page to move it"
          className="mt-2 hidden min-h-11 w-full cursor-grab items-center justify-center gap-1 rounded-lg text-xs text-gray-400 hover:bg-gray-800 sm:flex"
          onDragStart={(event) => {
            if (disabled) { event.preventDefault(); return; }
            dragged.current = page.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(page.id));
          }} onDragEnd={() => { dragged.current = null; setOver(null); }}>
          <GripVertical className="h-4 w-4" aria-hidden="true" />Drag to move
        </button>
      </li>)}
    </ol>
  </div>;
}
