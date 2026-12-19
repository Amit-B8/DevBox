'use client';

import { useEffect, useRef, useState } from 'react';
import { Images, Plus } from 'lucide-react';
import { imageAccept } from '@/lib/browser-images';
import { createScanPdf, defaultScanEdits, MAX_SCAN_BYTES, MAX_SCAN_PAGES, normalizeScan, scanJpeg, type ScanEdits } from '@/lib/document-scanner';
import { MAX_IMAGE_BYTES, type PdfPageSize } from '@/lib/file-tools';
import ScanCamera from './ScanCamera';
import ScanPageEditor from './ScanPageEditor';
import ScanPageList from './ScanPageList';
import ScanPdfActions from './ScanPdfActions';
import ScanClearDialog from './ScanClearDialog';
import { useFileTask, useObjectUrls } from './useFileTask';
import { button, field, panel, primaryButton } from './styles';

type ScanPage = { id: number; blob: Blob; preview: string; edits: ScanEdits };

export default function DocumentScanner() {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [size, setSize] = useState<PdfPageSize>('a4');
  const [result, setResult] = useState<{ url: string; blob: Blob } | null>(null);
  const [name, setName] = useState('devbox-scan');
  const [showAddControls, setShowAddControls] = useState(true);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [cameraSession, setCameraSession] = useState(0);
  const gallery = useRef<HTMLInputElement>(null);
  const addHeading = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const nextId = useRef(0);
  const task = useFileTask();
  const urls = useObjectUrls();
  const editingPage = pages.find((page) => page.id === editing);

  // Wait for React to commit the new page controls and finish the task before focusing them.
  useEffect(() => {
    if (task.busy || !pendingFocus.current) return;
    const target = document.getElementById(pendingFocus.current);
    if (target && !target.matches(':disabled')) {
      target.focus();
      if (pendingFocus.current === 'scan-delivery-title') target.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (pendingFocus.current === 'scan-add-title') target.closest('section')?.scrollIntoView({ block: 'start', behavior: 'instant' });
      pendingFocus.current = null;
    }
  });

  function invalidate() { urls.revoke(result?.url); setResult(null); task.setError(''); task.setStatus(''); }
  function reset() { pendingFocus.current = null; setConfirmClear(false); task.reset(); urls.clear(); setResult(null); setPages([]); setEditing(null); setReplacing(null); setShowAddControls(true); setCameraSession((value) => value + 1); }
  function focusPage(id: number) { pendingFocus.current = `scan-edit-${id}`; }

  function addPage(id: number | null = null) {
    setReplacing(id); setShowAddControls(true); setCameraSession((value) => value + 1);
    pendingFocus.current = 'scan-add-title';
  }

  async function addFiles(files: Blob[]) {
    if (!files.length || task.busy || editing !== null) return;
    if (replacing !== null && files.length !== 1) { task.setError('Choose one photo to replace this page.'); return; }
    if (pages.length + files.length - (replacing !== null ? 1 : 0) > MAX_SCAN_PAGES) { task.setError('Add no more than 20 pages.'); return; }
    if (files.some((file) => !file.size || file.size > MAX_IMAGE_BYTES) || files.reduce((sum, file) => sum + file.size, 0) > 60 * 1024 * 1024) {
      task.setError('Use images up to 20 MB each and select no more than 60 MB at once.'); return;
    }
    const token = task.begin('Preparing photos…');
    if (token === null) return;
    invalidate();
    const added: ScanPage[] = [];
    let committed = false;
    try {
      let total = pages.filter((page) => page.id !== replacing).reduce((sum, page) => sum + page.blob.size, 0);
      for (const file of files) {
        if (!task.current(token)) return;
        const blob = await normalizeScan(file);
        if (!task.current(token)) return;
        total += blob.size;
        if (total > MAX_SCAN_BYTES) throw new Error('Prepared photos exceed 40 MB. Add fewer pages.');
        const thumbnail = await scanJpeg(blob, defaultScanEdits, 240);
        if (!task.current(token)) return;
        added.push({ id: replacing ?? ++nextId.current, blob, preview: urls.create(thumbnail.blob), edits: { ...defaultScanEdits } });
        task.setStatus(`Prepared ${added.length} of ${files.length} photos…`);
      }
      if (!task.current(token)) return;
      if (replacing !== null) {
        urls.revoke(pages.find((page) => page.id === replacing)?.preview);
        setPages((current) => current.map((page) => page.id === replacing ? added[0] : page));
      } else { setPages((current) => [...current, ...added]); }
      committed = true;
      setShowAddControls(false); setReplacing(null);
      task.setStatus(replacing !== null ? 'Page replaced. Your other pages are unchanged.' : `${added.length} ${added.length === 1 ? 'page added' : 'pages added'}. Add another page or create your PDF.`);
      pendingFocus.current = 'scan-add-another';
    } catch (caught) {
      if (task.current(token)) { task.setError(`${caught instanceof Error ? caught.message : 'Could not read these photos.'} No photos from this batch were added.`); task.setStatus(''); }
    } finally {
      if (!committed) added.forEach((page) => urls.revoke(page.preview));
      task.finish(token);
    }
  }

  async function savePage(edits: ScanEdits) {
    if (!editingPage) return;
    const token = task.begin('Saving page…');
    if (token === null) return;
    try {
      const thumbnail = await scanJpeg(editingPage.blob, edits, 240);
      if (!task.current(token)) return;
      invalidate();
      const preview = urls.create(thumbnail.blob);
      urls.revoke(editingPage.preview);
      setPages((current) => current.map((page) => page.id === editingPage.id ? { ...page, edits, preview } : page));
      setEditing(null);
      focusPage(editingPage.id);
      task.setStatus('Page edits saved.');
    } finally { task.finish(token); }
  }

  function move(index: number, target: number) {
    if (target < 0 || target >= pages.length) return;
    invalidate();
    const next = [...pages];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setPages(next);
    task.setStatus(`Page ${index + 1} moved to position ${target + 1}.`);
    focusPage(moved.id);
  }

  async function exportPdf() {
    if (!pages.length || editing !== null || replacing !== null) return;
    const token = task.begin('Creating PDF…');
    if (token === null) return;
    invalidate();
    setShowAddControls(false);
    try {
      const bytes = await createScanPdf(pages, size, () => !task.current(token), (completed) => {
        if (task.current(token)) task.setStatus(`Processed ${completed} of ${pages.length} pages…`);
      });
      if (!bytes || !task.current(token)) return;
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      setResult({ url: urls.create(blob), blob });
      pendingFocus.current = 'scan-delivery-title';
      task.setStatus('PDF ready to download or share.');
    } catch (caught) {
      if (task.current(token)) { task.setError(caught instanceof Error ? caught.message : 'Could not create this PDF. Try fewer pages.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  return <section aria-label="Document scanner" className={panel}>
    {!editingPage && !task.busy && showAddControls && <section aria-labelledby="scan-add-title" className="space-y-3">
      <h2 id="scan-add-title" ref={addHeading} tabIndex={-1} className="text-lg font-semibold">{replacing !== null ? `Replace page ${pages.findIndex((page) => page.id === replacing) + 1}` : 'Add pages'}</h2>
      <ScanCamera key={cameraSession} disabled={pages.length >= MAX_SCAN_PAGES && replacing === null} onCapture={(blob) => addFiles([blob])} />
      <input ref={gallery} className="hidden" type="file" accept={imageAccept} multiple={replacing === null} aria-label="Document photos"
        onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void addFiles(files); }} />
      <button type="button" className={`${button} w-full gap-2`} disabled={pages.length >= MAX_SCAN_PAGES && replacing === null} onClick={() => gallery.current?.click()}>
        <Images className="h-5 w-5" aria-hidden="true" />Choose photos
      </button>
      <p className="text-center text-xs text-gray-400">Camera or gallery · Up to 20 pages · Stays on this device</p>
      {pages.length > 0 && <button type="button" className={`${button} w-full`} onClick={() => { setShowAddControls(false); setReplacing(null); focusPage(pages[0].id); }}>Back to pages</button>}
    </section>}

    {editingPage && <ScanPageEditor key={editingPage.id} blob={editingPage.blob} initial={editingPage.edits}
      pageNumber={pages.indexOf(editingPage) + 1} onSave={savePage} onCancel={() => { setEditing(null); focusPage(editingPage.id); }} />}

    {!editingPage && pages.length > 0 && <>
      <ScanPageList pages={pages} disabled={task.busy || replacing !== null} onEdit={(id) => { setShowAddControls(false); setEditing(id); }} onRetake={addPage} onMove={move} onRemove={(id) => {
        const index = pages.findIndex((page) => page.id === id);
        invalidate(); urls.revoke(pages[index].preview);
        const remaining = pages.filter((page) => page.id !== id);
        setPages(remaining); if (!remaining.length) setShowAddControls(true);
        task.setStatus(`Page ${index + 1} removed.`);
        if (remaining.length) focusPage(remaining[Math.min(index, remaining.length - 1)].id);
      }} />
      <button id="scan-add-another" type="button" className={`${button} mt-4 w-full gap-2 border-dashed`} disabled={task.busy || pages.length >= MAX_SCAN_PAGES || replacing !== null} onClick={() => addPage()}>
        <Plus className="h-5 w-5" aria-hidden="true" />Add another page
      </button>
      <details className="mt-4 rounded-lg border border-gray-700 px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm text-gray-300">PDF options</summary>
        <fieldset disabled={task.busy || replacing !== null} className="grid gap-4 pb-4 sm:grid-cols-2">
        <label className="text-sm">PDF page size<select value={size} onChange={(event) => { invalidate(); setSize(event.target.value as PdfPageSize); }} className={field}>
          <option value="a4">A4</option><option value="letter">US Letter</option><option value="image">Fit to photo</option>
        </select></label>
        <label className="text-sm">File name<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} className={field} autoComplete="off" /></label>
        </fieldset>
      </details>
      <button type="button" className={`${primaryButton} mt-4 w-full`} disabled={task.busy || replacing !== null} onClick={() => void exportPdf()}>Create scanned PDF</button>
    </>}
    {(pages.length > 0 || task.busy || task.error) && <button type="button" className={`${button} mt-3 w-full`} disabled={editing !== null}
      onClick={() => { if (pages.length) setConfirmClear(true); else reset(); }}>{task.busy ? 'Cancel and clear pages' : 'Clear all pages'}</button>}
    {confirmClear && <ScanClearDialog count={pages.length} onConfirm={reset} onCancel={() => setConfirmClear(false)} />}
    <p role="status" className="mt-4 text-sm text-gray-300">{task.status}</p>
    <p role="alert" className="mt-2 text-sm text-red-300">{task.error}</p>
    {result && !editingPage && <ScanPdfActions key={result.url} blob={result.blob} url={result.url} name={name} />}
  </section>;
}
