'use client';

import { useRef, useState } from 'react';
import { playUiSound } from '@/lib/ui-sounds';
import type { PDFDocument } from 'pdf-lib';
import FileDropzone from './FileDropzone';
import { useFileTask, useObjectUrls } from './useFileTask';
import { button, field, panel, primaryButton } from './styles';
import { fileStem, formatBytes, MAX_SPLIT_PAGES, parsePageSelection } from '@/lib/file-tools';
import { extractPdfPages, loadPdf, splitPdfPages, yieldToBrowser } from '@/lib/pdf-files';

export default function PdfSplitter() {
  const document = useRef<PDFDocument | null>(null);
  const [source, setSource] = useState<{ name: string; size: number; pages: number } | null>(null);
  const [selection, setSelection] = useState('');
  const [result, setResult] = useState<{ url: string; name: string; size: number } | null>(null);
  const task = useFileTask();
  const urls = useObjectUrls();

  function clearResult() { urls.revoke(result?.url); setResult(null); }
  function reset() {
    task.reset(); urls.clear(); document.current = null; setSource(null); setSelection(''); setResult(null);
  }

  async function upload(files: File[]) {
    if (task.busy) return;
    if (files.length !== 1) { clearResult(); task.setStatus(''); task.setError('Choose one PDF at a time.'); return; }
    reset();
    const token = task.begin('Reading PDF…');
    if (token === null) return;
    try {
      const pdf = await loadPdf(files[0]);
      if (!task.current(token)) return;
      document.current = pdf;
      setSource({ name: files[0].name, size: files[0].size, pages: pdf.getPageCount() });
      task.setStatus('PDF ready. Enter the pages to extract, or split every page.');
    } catch (error) {
      if (task.current(token)) { task.setError(error instanceof Error ? error.message : 'Could not read this PDF.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  async function process(all: boolean) {
    const pdf = document.current;
    if (!pdf || !source) return;
    const token = task.begin(all ? 'Separating pages…' : 'Extracting pages…');
    if (token === null) return;
    clearResult();
    try {
      let indices: number[] = [];
      if (!all) {
        try { indices = parsePageSelection(selection, source.pages); }
        catch (error) { task.setError((error as Error).message); task.setStatus(''); return; }
      }
      await yieldToBrowser();
      if (!task.current(token)) return;
      const bytes = all
        ? await splitPdfPages(pdf, source.name, (completed) => { if (task.current(token)) task.setStatus(`Prepared ${completed} of ${source.pages} pages…`); }, () => !task.current(token))
        : await extractPdfPages(pdf, indices);
      if (!bytes || !task.current(token)) return;
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: all ? 'application/zip' : 'application/pdf' });
      const name = `${fileStem(source.name)}-${all ? 'pages.zip' : 'extracted.pdf'}`;
      setResult({ url: urls.create(blob), name, size: blob.size });
      task.setStatus(all ? `${source.pages} separate PDFs are ready in one ZIP.` : `${indices.length} ${indices.length === 1 ? 'page' : 'pages'} extracted. Download your PDF below.`);
      void playUiSound('success');
    } catch {
      if (task.current(token)) { task.setError('Could not create the result. Try fewer pages or a smaller, unlocked PDF. Split-all is limited to 200 pages and 100 MB of output.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  return <section aria-label="PDF splitter" className={panel} aria-busy={task.busy}>
    <FileDropzone label="Choose a PDF" accept="application/pdf,.pdf" disabled={task.busy} hint="One PDF, up to 50 MB and 500 pages. Split-all supports up to 200 pages. Files stay in your browser." onFiles={upload} />
    {source && <div className="mt-5 space-y-4">
      <p className="break-all font-medium">{source.name}</p>
      <p className="text-sm text-gray-400">{formatBytes(source.size)} · {source.pages} {source.pages === 1 ? 'page' : 'pages'}</p>
      <label className="block text-sm font-medium" htmlFor="pdf-pages">Pages to extract</label>
      <input id="pdf-pages" type="text" value={selection} disabled={task.busy} onChange={(event) => { setSelection(event.target.value); clearResult(); task.setError(''); task.setStatus(''); }} placeholder="1-3,5,8-10" aria-describedby="pdf-pages-help pdf-split-error" aria-invalid={!!task.error} className={field} />
      <p id="pdf-pages-help" className="text-sm text-gray-400">Use commas and ascending ranges. Pages follow the order you enter; repeated pages are included once.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={task.busy} onClick={() => process(false)}>Extract selected pages</button>
        <button type="button" className={button} disabled={task.busy || source.pages > MAX_SPLIT_PAGES} onClick={() => process(true)}>Split every page into ZIP</button>
      </div>
      {source.pages > MAX_SPLIT_PAGES && <p className="text-sm text-amber-300">Extract a range of 200 pages or fewer, then upload that PDF to split every page.</p>}
    </div>}
    {(source || task.busy || task.error) && <button type="button" className={`${button} mt-4`} onClick={reset}>{task.busy ? 'Cancel and reset' : 'Clear PDF'}</button>}
    <p role="status" className="mt-4 text-sm text-gray-300">{task.status}</p>
    <p id="pdf-split-error" role="alert" className="mt-2 text-sm text-red-300">{task.error}</p>
    {result && <a className={`${primaryButton} mt-4 max-w-full break-all`} href={result.url} download={result.name}>Download {result.name} ({formatBytes(result.size)})</a>}
  </section>;
}
