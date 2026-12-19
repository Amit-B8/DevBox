'use client';

import { useEffect, useRef, useState } from 'react';
import { defaultScanEdits, renderScan, type ScanEdits, type ScanFilter } from '@/lib/document-scanner';
import { button, field, primaryButton } from './styles';

export default function ScanPageEditor({ blob, initial, pageNumber, onSave, onCancel }: {
  blob: Blob; initial: ScanEdits; pageNumber: number; onSave: (edits: ScanEdits) => Promise<void>; onCancel: () => void;
}) {
  const [edits, setEdits] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    let active = true;
    // Draw into a separate canvas so a slow, obsolete decode cannot overwrite the latest preview.
    const canvas = document.createElement('canvas');
    const timer = window.setTimeout(async () => {
      try {
        await renderScan(blob, edits, canvas, 800);
        if (!active || !preview.current) return;
        preview.current.width = canvas.width;
        preview.current.height = canvas.height;
        const context = preview.current.getContext('2d');
        if (!context) throw new Error('Could not display the preview.');
        context.drawImage(canvas, 0, 0);
        setPreviewReady(true);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not preview this page.');
      } finally { canvas.width = canvas.height = 0; }
    }, 100);
    return () => { active = false; window.clearTimeout(timer); };
  }, [blob, edits]);

  function update(next: ScanEdits) { setEdits(next); setPreviewReady(false); setError(''); }

  return <section aria-labelledby="scan-editor-title" className="space-y-3 rounded-xl border border-blue-500/50 bg-gray-950 p-3 sm:p-4">
    <h2 ref={heading} tabIndex={-1} id="scan-editor-title" className="text-lg font-semibold">Edit page {pageNumber}</h2>
    <p className="text-xs text-gray-400">Trim the original photo&apos;s edges, then rotate or adjust contrast. Save to keep changes.</p>
    <div className="flex min-h-40 justify-center rounded-lg bg-gray-800 p-2" aria-busy={!previewReady}>
      <canvas ref={preview} role="img" aria-label={`Edited preview of page ${pageNumber}`} className="max-h-[36svh] max-w-full object-contain" />
    </div>
    <p role="status" className="text-sm text-gray-400">{previewReady ? 'Preview updated.' : 'Updating preview…'}</p>
    <fieldset disabled={saving} className="grid grid-cols-2 gap-x-4 gap-y-2">
      <legend className="mb-3 text-sm font-medium">Trim from each edge</legend>
      {(['top', 'right', 'bottom', 'left'] as const).map((edge) => <label key={edge} className="block text-sm capitalize">
        {edge} crop: {edits[edge]}%
        <input type="range" min="0" max="45" step="1" value={edits[edge]} aria-label={`${edge} crop`}
          onChange={(event) => update({ ...edits, [edge]: Number(event.target.value) })}
          className="block min-h-11 w-full accent-blue-400" />
      </label>)}
      <label className="text-sm">Page filter
        <select value={edits.filter} onChange={(event) => update({ ...edits, filter: event.target.value as ScanFilter })} className={field}>
          <option value="original">Original color</option><option value="grayscale">Grayscale</option><option value="document">Document contrast</option>
        </select>
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <button type="button" className={button} onClick={() => update({ ...edits, rotation: (edits.rotation + 90) % 360 })}>Rotate right</button>
        <p className="py-3 text-sm text-gray-400">{edits.rotation}°</p>
      </div>
      <button type="button" className={button} onClick={() => update({ ...defaultScanEdits })}>Reset edits</button>
    </fieldset>
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    <div className="sticky bottom-2 z-10 grid grid-cols-2 gap-3 rounded-lg border border-gray-800 bg-gray-950/95 p-2 backdrop-blur-sm">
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
