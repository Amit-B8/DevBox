'use client';

import { useRef, useState } from 'react';
import { playUiSound } from '@/lib/ui-sounds';
import Image from 'next/image';
import { encodeImage, imageAccept, readImage } from '@/lib/browser-images';
import { fitDimensions, formatBytes, imagePageLayout, MAX_OUTPUT_BYTES, type PdfOrientation, type PdfPageSize } from '@/lib/file-tools';
import { yieldToBrowser } from '@/lib/pdf-files';
import FileDropzone from './FileDropzone';
import { useFileTask, useObjectUrls } from './useFileTask';
import { button, field, panel, primaryButton } from './styles';

type ImageItem = { id: number; file: File; thumbnail: string; width: number; height: number };
const MAX_FILES = 20;
const MAX_TOTAL_BYTES = 60 * 1024 * 1024;
const MAX_TOTAL_PIXELS = 80_000_000;

export default function ImagesToPdf() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [size, setSize] = useState<PdfPageSize>('a4');
  const [orientation, setOrientation] = useState<PdfOrientation>('auto');
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const nextId = useRef(0);
  const task = useFileTask();
  const urls = useObjectUrls();

  function invalidate() { urls.revoke(result?.url); setResult(null); task.setStatus(''); task.setError(''); }
  function reset() { task.reset(); urls.clear(); setImages([]); setResult(null); }
  async function addFiles(files: File[]) {
    if (task.busy || !files.length) return;
    if (images.length + files.length > MAX_FILES) { task.setError('Add no more than 20 images total.'); return; }
    if ([...images.map((item) => item.file), ...files].reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) {
      task.setError('Keep the combined image files under 60 MB.'); return;
    }
    const token = task.begin('Reading images…');
    if (token === null) return;
    urls.revoke(result?.url); setResult(null);
    const added: ImageItem[] = [];
    let committed = false;
    try {
      let pixels = images.reduce((sum, item) => sum + item.width * item.height, 0);
      for (const file of files) {
        if (!task.current(token)) return;
        const decoded = await readImage(file);
        try {
          if (!task.current(token)) return;
          pixels += decoded.width * decoded.height;
          if (pixels > MAX_TOTAL_PIXELS) throw new Error('These images exceed 80 megapixels combined. Add fewer or smaller images.');
          const dimensions = fitDimensions(decoded.width, decoded.height, 320, 320);
          const thumbnail = await encodeImage(decoded.image, dimensions.width, dimensions.height, 'image/jpeg', 0.75);
          if (!task.current(token)) return;
          added.push({ id: ++nextId.current, file, thumbnail: urls.create(thumbnail), width: decoded.width, height: decoded.height });
          task.setStatus(`Read ${added.length} of ${files.length} new images…`);
        } finally { decoded.dispose(); }
        await yieldToBrowser();
      }
      if (!task.current(token)) return;
      setImages((existing) => [...existing, ...added]);
      committed = true;
      task.setStatus(`${images.length + added.length} ${images.length + added.length === 1 ? 'image' : 'images'} ready. Use Move up and Move down to set the page order.`);
    } catch (error) {
      if (task.current(token)) {
        task.setError(`${error instanceof Error ? error.message : 'Could not read these images.'} No images from this batch were added.`);
        task.setStatus('');
      }
    } finally {
      if (!committed) added.forEach((item) => urls.revoke(item.thumbnail));
      task.finish(token);
    }
  }

  function move(from: number, to: number) {
    if (task.busy || to < 0 || to >= images.length) return;
    invalidate();
    const ordered = [...images];
    const [item] = ordered.splice(from, 1);
    ordered.splice(to, 0, item);
    setImages(ordered);
    task.setStatus(`${item.file.name} moved to position ${to + 1}.`);
  }

  async function convert() {
    if (!images.length) { task.setError('Add at least one image.'); return; }
    const token = task.begin('Creating PDF…');
    if (token === null) return;
    urls.revoke(result?.url); setResult(null);
    try {
      const { PDFDocument } = await import('pdf-lib');
      if (!task.current(token)) return;
      const pdf = await PDFDocument.create();
      let total = 0;
      for (let index = 0; index < images.length; index++) {
        if (!task.current(token)) return;
        const decoded = await readImage(images[index].file);
        try {
          if (!task.current(token)) return;
          // Rasterize consistently so browser-decoded orientation matches the preview.
          const blob = await encodeImage(decoded.image, decoded.width, decoded.height, 'image/jpeg', 0.92);
          if (!task.current(token)) return;
          total += blob.size;
          if (total > MAX_OUTPUT_BYTES) throw new Error('PDF would exceed the output limit.');
          const image = await pdf.embedJpg(await blob.arrayBuffer());
          const layout = imagePageLayout(decoded.width, decoded.height, size, orientation);
          const page = pdf.addPage([layout.pageWidth, layout.pageHeight]);
          page.drawImage(image, { x: layout.x, y: layout.y, width: layout.width, height: layout.height });
          await pdf.flush();
        } finally { decoded.dispose(); }
        if (!task.current(token)) return;
        task.setStatus(`Prepared page ${index + 1} of ${images.length}…`);
        await yieldToBrowser();
      }
      const bytes = await pdf.save();
      if (!task.current(token)) return;
      if (bytes.byteLength > MAX_OUTPUT_BYTES) throw new Error('PDF exceeds the output limit.');
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      setResult({ url: urls.create(blob), size: blob.size });
      task.setStatus(`Your ${images.length}-page PDF is ready to download.`);
      void playUiSound('success');
    } catch {
      if (task.current(token)) { task.setError('Could not create the PDF. Try fewer or smaller images. Output is limited to 100 MB.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  return <section aria-label="Images to PDF converter" className={panel} aria-busy={task.busy}>
    <FileDropzone accept={imageAccept} multiple label="Choose images" disabled={task.busy} onFiles={addFiles} hint="JPEG, PNG, and WebP. Up to 20 images; 20 MB per file, 60 MB and 80 megapixels total. Each image: up to 24 megapixels and 8,192 pixels per edge." />
    {images.length > 0 && <>
      <h2 className="mt-6 font-semibold">Page order ({images.length} {images.length === 1 ? 'image' : 'images'})</h2>
      <ol className="mt-3 space-y-3">
        {images.map((item, index) => <li key={item.id} className="flex flex-col gap-3 rounded-lg border border-gray-700 p-3 sm:flex-row sm:items-center">
          <Image unoptimized src={item.thumbnail} width={96} height={96} alt={`Preview for page ${index + 1}`} className="h-24 w-24 shrink-0 rounded bg-gray-800 object-contain" />
          <div className="min-w-0 flex-1">
            <p className="break-all text-sm font-medium">{index + 1}. {item.file.name}</p>
            <p className="mt-1 text-xs text-gray-400">{item.width} × {item.height} px · {formatBytes(item.file.size)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={button} aria-label={`Move image ${index + 1} up`} disabled={task.busy || index === 0} onClick={() => move(index, index - 1)}>Move up</button>
              <button type="button" className={button} aria-label={`Move image ${index + 1} down`} disabled={task.busy || index === images.length - 1} onClick={() => move(index, index + 1)}>Move down</button>
              <button type="button" className={button} aria-label={`Remove image ${index + 1}: ${item.file.name}`} disabled={task.busy} onClick={() => { invalidate(); urls.revoke(item.thumbnail); setImages(images.filter((image) => image.id !== item.id)); }}>Remove</button>
            </div>
          </div>
        </li>)}
      </ol>
      <fieldset disabled={task.busy} className="mt-5 grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-semibold">PDF pages</legend>
        <label className="text-sm">Page size<select value={size} onChange={(event) => { setSize(event.target.value as PdfPageSize); invalidate(); }} className={field}><option value="a4">A4</option><option value="letter">US Letter</option><option value="image">Fit to image</option></select></label>
        <label className="text-sm">Orientation<select value={orientation} onChange={(event) => { setOrientation(event.target.value as PdfOrientation); invalidate(); }} className={field}><option value="auto">Automatic (per image)</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
      </fieldset>
      <p className="mt-3 text-sm text-gray-400">Each image becomes one page without stretching. Transparent areas become white. Images are re-encoded as high-quality JPEG; animation and image metadata are not preserved.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={task.busy} onClick={convert} className={primaryButton}>Create PDF</button>
        {(images.length > 0 || task.busy || task.error) && <button type="button" className={button} onClick={reset}>{task.busy ? 'Cancel and clear all' : 'Clear all images'}</button>}
      </div>
    </>}
    {images.length === 0 && (task.busy || task.error) && <div className="mt-5">
      <button type="button" className={button} onClick={reset}>{task.busy ? 'Cancel and clear all' : 'Clear all images'}</button>
    </div>}
    <p role="status" className="mt-4 text-sm text-gray-300">{task.status}</p>
    <p role="alert" className="mt-2 text-sm text-red-300">{task.error}</p>
    {result && <a href={result.url} download="images-combined.pdf" className={`${primaryButton} mt-4`}>Download PDF ({formatBytes(result.size)})</a>}
  </section>;
}
