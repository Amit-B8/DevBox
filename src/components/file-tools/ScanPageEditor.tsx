'use client';

import { useEffect, useRef, useState } from 'react';
import { defaultScanEdits, renderScan, type ScanEdits, type ScanFilter } from '@/lib/document-scanner';
import { button, field, primaryButton } from './styles';
import { rotateScanCrop } from '@/lib/scan-crop';
import ScanCropBox from './ScanCropBox';

export default function ScanPageEditor({ blob, initial, pageNumber, onSave, onCancel }: {
  blob: Blob; initial: ScanEdits; pageNumber: number; onSave: (edits: ScanEdits) => Promise<void>; onCancel: () => void;
}) {
  const [edits, setEdits] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const preview = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('section')?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, []);
  useEffect(() => {
    let active = true;
    // Draw into a separate canvas so a slow, obsolete decode cannot overwrite the latest preview.
    const canvas = document.createElement('canvas');
    const timer = window.setTimeout(async () => {
      try {
        await renderScan(blob, { ...defaultScanEdits, rotation: edits.rotation, filter: edits.filter }, canvas, 800);
        if (!active || !preview.current) return;
        preview.current.width = canvas.width;
        preview.current.height = canvas.height;
        const context = preview.current.getContext('2d');
        if (!context) throw new Error('Could not display the preview.');
        context.drawImage(canvas, 0, 0);
        setDimensions({ width: canvas.width, height: canvas.height });
        setPreviewReady(true);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not preview this page.');
      } finally { canvas.width = canvas.height = 0; }
    }, 100);
    return () => { active = false; window.clearTimeout(timer); };
  }, [blob, edits.rotation, edits.filter]);

  function update(next: ScanEdits) {
    if (next.rotation !== edits.rotation || next.filter !== edits.filter) setPreviewReady(false);
    setEdits(next); setError('');
  }

  return <section aria-labelledby="scan-editor-title" className="space-y-3 rounded-xl border border-blue-500/50 bg-gray-950 p-3 sm:p-4">
    <h2 ref={heading} tabIndex={-1} id="scan-editor-title" className="text-lg font-semibold">Edit page {pageNumber}</h2>
    <p id="scan-crop-help" className="text-xs text-gray-400">Drag the corners to crop.<span className="sr-only"> Arrow keys adjust a focused corner; hold Shift for larger steps.</span></p>
    <ScanCropBox crop={rotateScanCrop(edits, edits.rotation)} {...dimensions} disabled={saving || !previewReady}
      onChange={(crop) => update({ ...edits, ...rotateScanCrop(crop, (360 - edits.rotation) % 360) })}>
      <canvas ref={preview} role="img" aria-label={`Photo and crop selection for page ${pageNumber}`} className="block h-full w-full" />
    </ScanCropBox>
    <div className="flex items-center justify-between gap-3">
      <p role="status" className="text-xs text-gray-400">{previewReady ? 'Preview updated.' : 'Updating preview…'}</p>
      <button type="button" disabled={saving || !previewReady} className={button} onClick={() => update({ ...edits, rotation: (edits.rotation + 90) % 360 })}>Rotate right</button>
    </div>
    <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-gray-300">More options</summary>
      <fieldset disabled={saving} className="grid gap-3 pb-3 sm:grid-cols-2">
      <label className="text-sm">Page filter
        <select value={edits.filter} onChange={(event) => update({ ...edits, filter: event.target.value as ScanFilter })} className={field}>
          <option value="original">Original color</option><option value="grayscale">Grayscale</option><option value="document">Document contrast</option>
        </select>
      </label>
      <button type="button" className={button} onClick={() => update({ ...defaultScanEdits })}>Reset edits</button>
      </fieldset>
    </details>
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    <div className="grid grid-cols-2 gap-3 rounded-lg border border-gray-800 bg-gray-950 p-2">
      <button type="button" className={primaryButton} disabled={saving || !previewReady || !!error} onClick={async () => {
        setSaving(true);
        try { await onSave(edits); }
        catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save edits.'); }
        finally { setSaving(false); }
      }}>{saving ? 'Saving…' : 'Save page'}</button>
      <button type="button" className={button} disabled={saving} onClick={onCancel}>Cancel edits</button>
    </div>
  </section>;
}
