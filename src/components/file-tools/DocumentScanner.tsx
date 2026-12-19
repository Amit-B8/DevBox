'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { imageAccept } from '@/lib/browser-images';
import { createScanPdf, defaultScanEdits, MAX_SCAN_BYTES, MAX_SCAN_PAGES, normalizeScan, scanJpeg, type ScanEdits } from '@/lib/document-scanner';
import { formatBytes, MAX_IMAGE_BYTES, type PdfPageSize } from '@/lib/file-tools';
import FileDropzone from './FileDropzone';
import ScanCamera from './ScanCamera';
import ScanPageEditor from './ScanPageEditor';
import { useFileTask, useObjectUrls } from './useFileTask';
import { button, field, panel, primaryButton } from './styles';

type ScanPage = { id: number; blob: Blob; preview: string; edits: ScanEdits };

export default function DocumentScanner() {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [size, setSize] = useState<PdfPageSize>('a4');
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [name, setName] = useState('scanned-document');
  const [cameraSession, setCameraSession] = useState(0);
  const nextId = useRef(0);
  const task = useFileTask();
  const urls = useObjectUrls();
  const editingPage = pages.find((page) => page.id === editing);

  function invalidate() { urls.revoke(result?.url); setResult(null); task.setError(''); task.setStatus(''); }
  function reset() { task.reset(); urls.clear(); setResult(null); setPages([]); setEditing(null); setCameraSession((value) => value + 1); }
  function focusPage(id: number) { requestAnimationFrame(() => document.getElementById(`scan-edit-${id}`)?.focus()); }

  async function addFiles(files: Blob[]) {
    if (!files.length || task.busy || editing !== null) return;
    if (pages.length + files.length > MAX_SCAN_PAGES) { task.setError('Add no more than 20 pages.'); return; }
    if (files.some((file) => !file.size || file.size > MAX_IMAGE_BYTES) || files.reduce((sum, file) => sum + file.size, 0) > 60 * 1024 * 1024) {
      task.setError('Use images up to 20 MB each and select no more than 60 MB at once.'); return;
    }
    const token = task.begin('Preparing photos…');
    if (token === null) return;
    invalidate();
    const added: ScanPage[] = [];
    let committed = false;
    try {
      let total = pages.reduce((sum, page) => sum + page.blob.size, 0);
      for (const file of files) {
        if (!task.current(token)) return;
        const blob = await normalizeScan(file);
        if (!task.current(token)) return;
        total += blob.size;
        if (total > MAX_SCAN_BYTES) throw new Error('Prepared photos exceed 40 MB. Add fewer pages.');
        const thumbnail = await scanJpeg(blob, defaultScanEdits, 240);
        if (!task.current(token)) return;
        added.push({ id: ++nextId.current, blob, preview: urls.create(thumbnail.blob), edits: { ...defaultScanEdits } });
        task.setStatus(`Prepared ${added.length} of ${files.length} photos…`);
      }
      if (!task.current(token)) return;
      setPages((current) => [...current, ...added]);
      committed = true;
      task.setStatus(`${added.length} ${added.length === 1 ? 'page added' : 'pages added'}. Edit each page to crop, rotate, or adjust contrast.`);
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

  function move(index: number, direction: number) {
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    invalidate();
    const next = [...pages];
    [next[index], next[target]] = [next[target], next[index]];
    setPages(next);
    task.setStatus(`Page ${index + 1} moved to position ${target + 1}.`);
  }

  async function exportPdf() {
    const token = task.begin('Creating PDF…');
    if (token === null) return;
    invalidate();
    try {
      const bytes = await createScanPdf(pages, size, () => !task.current(token), (completed) => {
        if (task.current(token)) task.setStatus(`Processed ${completed} of ${pages.length} pages…`);
      });
      if (!bytes || !task.current(token)) return;
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      setResult({ url: urls.create(blob), size: blob.size });
      task.setStatus('PDF ready. Download it below; pages are not saved when you leave this tool.');
    } catch (caught) {
      if (task.current(token)) { task.setError(caught instanceof Error ? caught.message : 'Could not create this PDF. Try fewer pages.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  const filename = name.trim().replace(/[^a-zA-Z0-9 _-]/g, '-').slice(0, 80) || 'scanned-document';
  return <section aria-label="Document scanner" className={panel}>
    {!editingPage && !task.busy && <ScanCamera key={cameraSession} disabled={pages.length >= MAX_SCAN_PAGES} onCapture={(blob) => addFiles([blob])} />}
    <FileDropzone accept={imageAccept} multiple disabled={task.busy || editing !== null || pages.length >= MAX_SCAN_PAGES}
      label="Choose document photos" onFiles={addFiles} hint="JPG, PNG, or WebP. Up to 20 pages; 20 MB per image and 24 megapixels. HEIC is not supported; export it as JPG first." />
    <p className="mt-3 text-sm text-gray-400">Use good lighting and hold the camera directly above the page. This version uses manual cropping, not automatic edge detection or OCR.</p>

    {editingPage && <ScanPageEditor key={editingPage.id} blob={editingPage.blob} initial={editingPage.edits}
      pageNumber={pages.indexOf(editingPage) + 1} onSave={savePage} onCancel={() => { setEditing(null); focusPage(editingPage.id); }} />}

    {pages.length > 0 && <>
      <h2 className="mt-6 text-lg font-semibold">Pages ({pages.length} / 20)</h2>
      <ol className="mt-3 space-y-3">
        {pages.map((page, index) => <li key={page.id} className="flex flex-col gap-3 rounded-lg border border-gray-700 bg-gray-950 p-3 sm:flex-row sm:items-center">
          <Image unoptimized src={page.preview} alt={`Preview of page ${index + 1}`} width={100} height={130} className="h-32 w-24 shrink-0 rounded bg-gray-800 object-contain" />
          <div className="min-w-0 flex-1">
            <p className="mb-2 font-medium">Page {index + 1}</p>
            <div className="flex flex-wrap gap-2">
              <button id={`scan-edit-${page.id}`} type="button" className={button} disabled={task.busy || editing !== null} onClick={() => setEditing(page.id)}>Edit page {index + 1}</button>
              <button type="button" className={button} disabled={task.busy || editing !== null || index === 0} aria-label={`Move page ${index + 1} up`} onClick={() => move(index, -1)}>Move up</button>
              <button type="button" className={button} disabled={task.busy || editing !== null || index === pages.length - 1} aria-label={`Move page ${index + 1} down`} onClick={() => move(index, 1)}>Move down</button>
              <button type="button" className={button} disabled={task.busy || editing !== null} aria-label={`Remove page ${index + 1}`} onClick={() => {
                invalidate(); urls.revoke(page.preview); setPages((current) => current.filter((item) => item.id !== page.id)); task.setStatus(`Page ${index + 1} removed.`);
              }}>Remove</button>
            </div>
          </div>
        </li>)}
      </ol>
      <fieldset disabled={task.busy || editing !== null} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">PDF page size<select value={size} onChange={(event) => { invalidate(); setSize(event.target.value as PdfPageSize); }} className={field}>
          <option value="a4">A4</option><option value="letter">US Letter</option><option value="image">Fit to photo</option>
        </select></label>
        <label className="text-sm">File name<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} className={field} autoComplete="off" /></label>
      </fieldset>
      <p className="mt-3 text-sm text-gray-400">Photos are resized to at most 2,000 pixels on the longest edge. PDF pages follow each photo&apos;s orientation without stretching it.</p>
      <button type="button" className={`${primaryButton} mt-5`} disabled={task.busy || editing !== null} onClick={() => void exportPdf()}>Create scanned PDF</button>
    </>}
    {(pages.length > 0 || task.busy || task.error) && <button type="button" className={`${button} ml-0 mt-5 sm:ml-3`} disabled={editing !== null} onClick={reset}>{task.busy ? 'Cancel and clear pages' : 'Clear all pages'}</button>}
    <p role="status" className="mt-4 text-sm text-gray-300">{task.status}</p>
    <p role="alert" className="mt-2 text-sm text-red-300">{task.error}</p>
    {result && <a href={result.url} download={`${filename}.pdf`} className={`${primaryButton} mt-4`}>Download PDF ({formatBytes(result.size)})</a>}
  </section>;
}
