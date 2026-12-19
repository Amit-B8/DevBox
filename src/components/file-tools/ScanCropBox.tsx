'use client';

import { useRef, type ReactNode } from 'react';
import { resizeScanCrop, type CropCorner, type ScanCrop } from '@/lib/scan-crop';

export default function ScanCropBox({ crop, width, height, disabled, onChange, children }: {
  crop: ScanCrop; width: number; height: number; disabled: boolean; onChange: (crop: ScanCrop) => void; children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; width: number; height: number; crop: ScanCrop; corner: CropCorner } | null>(null);
  return <div className="flex justify-center overflow-hidden rounded-lg bg-gray-800 p-6">
    <p id="scan-crop-selection" role="status" className="sr-only">Selected area: {Math.round(100 - crop.left - crop.right)}% width by {Math.round(100 - crop.top - crop.bottom)}% height.</p>
    <div ref={frame} className="relative" style={{ width: `min(100%, ${width / height * 38}svh)`, aspectRatio: `${width} / ${height}` }}>
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute border-2 border-blue-300" style={{ top: `${crop.top}%`, right: `${crop.right}%`, bottom: `${crop.bottom}%`, left: `${crop.left}%`, boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.6)' }}>
          <div className="absolute inset-x-1/3 inset-y-0 border-x border-white/20" />
          <div className="absolute inset-x-0 inset-y-1/3 border-y border-white/20" />
        </div>
      </div>
      {(['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const).map((corner) => <button key={corner}
        type="button" disabled={disabled} aria-label={`${corner.replace('-', ' ')} crop corner`} aria-describedby="scan-crop-help scan-crop-selection"
        className="absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-lg focus-visible:bg-blue-500/60 focus-visible:outline-2 focus-visible:outline-blue-200 disabled:opacity-40"
        style={{ left: `${corner.endsWith('left') ? crop.left : 100 - crop.right}%`, top: `${corner.startsWith('top') ? crop.top : 100 - crop.bottom}%` }}
        onPointerDown={(event) => {
          if (disabled || !event.isPrimary || event.button !== 0 || !frame.current) return;
          event.preventDefault(); event.currentTarget.focus({ preventScroll: true });
          const bounds = frame.current.getBoundingClientRect();
          drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, width: bounds.width, height: bounds.height, crop, corner };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const active = drag.current;
          if (disabled || !active || active.pointer !== event.pointerId) return;
          onChange(resizeScanCrop(active.crop, active.corner, (event.clientX - active.x) / active.width * 100, (event.clientY - active.y) / active.height * 100));
        }}
        onPointerUp={(event) => {
          if (drag.current?.pointer !== event.pointerId) return;
          drag.current = null;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        }}
        onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          const step = event.shiftKey ? 5 : 1;
          onChange(resizeScanCrop(crop, corner, event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
            event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0));
        }}>
        <span aria-hidden="true" className={`h-5 w-5 border-white ${corner.startsWith('top') ? 'border-t-[3px]' : 'border-b-[3px]'} ${corner.endsWith('left') ? 'border-l-[3px]' : 'border-r-[3px]'}`} />
      </button>)}
    </div>
  </div>;
}
