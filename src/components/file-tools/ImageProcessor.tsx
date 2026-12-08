'use client';

import { useState } from 'react';
import { playUiSound } from '@/lib/ui-sounds';
import Image from 'next/image';
import { encodeImage, imageAccept, imageFormats, readImage, type ImageFormat } from '@/lib/browser-images';
import { fileStem, fitDimensions, formatBytes, sizeChange } from '@/lib/file-tools';
import FileDropzone from './FileDropzone';
import { button, field, panel, primaryButton } from './styles';
import { useFileTask, useObjectUrls } from './useFileTask';

type Source = { file: File; url: string; format: ImageFormat; width: number; height: number };
type Result = { url: string; name: string; size: number; width: number; height: number };

export default function ImageProcessor({ mode }: { mode: 'convert' | 'compress' }) {
  const compress = mode === 'compress';
  const [source, setSource] = useState<Source | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [format, setFormat] = useState<ImageFormat>('image/jpeg');
  const [quality, setQuality] = useState(compress ? 80 : 90);
  const [resize, setResize] = useState(false);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const task = useFileTask();
  const urls = useObjectUrls();

  function invalidate() { urls.revoke(result?.url); setResult(null); task.setError(''); task.setStatus(''); }
  function reset() {
    task.reset(); urls.clear(); setSource(null); setResult(null); setWidth(''); setHeight(''); setResize(false);
  }
  async function upload(files: File[]) {
    if (task.busy) return;
    if (files.length !== 1) { invalidate(); task.setError('Choose one image at a time.'); return; }
    reset();
    const token = task.begin('Reading image…');
    if (token === null) return;
    try {
      const decoded = await readImage(files[0]);
      try {
        if (!task.current(token)) return;
        setSource({ file: files[0], url: urls.create(files[0]), format: decoded.format, width: decoded.width, height: decoded.height });
        setWidth(String(decoded.width)); setHeight(String(decoded.height));
        // Preserve transparency by default when compressing PNG or WebP.
        setFormat(compress ? decoded.format : 'image/jpeg');
        task.setStatus('Image ready. Choose your output settings.');
      } finally { decoded.dispose(); }
    } catch (error) {
      if (task.current(token)) { task.setError(error instanceof Error ? error.message : 'Could not read this image.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  async function process() {
    if (!source) return;
    const token = task.begin(compress ? 'Compressing image…' : 'Converting image…');
    if (token === null) return;
    urls.revoke(result?.url); setResult(null);
    try {
      let dimensions = { width: source.width, height: source.height };
      if (compress && resize) {
        try { dimensions = fitDimensions(source.width, source.height, Number(width), Number(height)); }
        catch { task.setError('Enter positive whole-number bounds up to 8,192 pixels, with no more than 24 megapixels.'); task.setStatus(''); return; }
      }
      const decoded = await readImage(source.file);
      try {
        if (!task.current(token)) return;
        const blob = await encodeImage(decoded.image, dimensions.width, dimensions.height, format, quality / 100);
        if (!task.current(token)) return;
        const extension = imageFormats.find((item) => item.type === format)!.extension;
        setResult({ url: urls.create(blob), name: `${fileStem(source.file.name)}-${compress ? 'compressed' : 'converted'}.${extension}`, size: blob.size, ...dimensions });
        task.setStatus('Processing complete. Review the result before downloading.');
        void playUiSound('success');
      } finally { decoded.dispose(); }
    } catch (error) {
      if (task.current(token)) { task.setError(error instanceof Error ? error.message : 'Could not process the image. Try a smaller file.'); task.setStatus(''); }
    } finally { task.finish(token); }
  }

  const change = source && result ? sizeChange(source.file.size, result.size) : null;
  return <section className={panel} aria-label={compress ? 'Image compressor' : 'Image converter'} aria-busy={task.busy}>
    <FileDropzone label="Choose an image" accept={imageAccept} disabled={task.busy} onFiles={upload} hint="JPEG, PNG, or WebP. Up to 20 MB, 24 megapixels, and 8,192 pixels per edge. Animated files produce a still image." />
    {source && <>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <figure className="min-w-0">
          <h2 className="mb-2 font-semibold">Original</h2>
          <Image unoptimized src={source.url} alt="Original image preview" width={source.width} height={source.height} className="h-56 w-full rounded-lg bg-gray-800 object-contain" />
          <figcaption className="mt-2 break-all text-sm text-gray-300">{source.file.name}<br />{imageFormats.find((item) => item.type === source.format)?.label} · {source.width} × {source.height} px · {formatBytes(source.file.size)}</figcaption>
        </figure>
        {result && <figure className="min-w-0">
          <h2 className="mb-2 font-semibold">Result</h2>
          <Image unoptimized src={result.url} alt="Processed image preview" width={result.width} height={result.height} className="h-56 w-full rounded-lg bg-gray-800 object-contain" />
          <figcaption className="mt-2 break-all text-sm text-gray-300">{result.name}<br />{result.width} × {result.height} px · {formatBytes(result.size)}</figcaption>
        </figure>}
      </div>
      <fieldset disabled={task.busy} className="mt-6 space-y-4 disabled:opacity-60">
        <legend className="mb-3 font-semibold">Output settings</legend>
        <label className="block text-sm">Output format
          <select value={format} onChange={(event) => { setFormat(event.target.value as ImageFormat); invalidate(); }} className={field}>
            {imageFormats.map((item) => <option key={item.type} value={item.type}>{item.label}</option>)}
          </select>
        </label>
        {format === 'image/jpeg' && <p className="rounded-lg border border-amber-900 bg-amber-950/20 p-3 text-sm text-amber-200">JPEG cannot keep transparency. Transparent areas will have a white background.</p>}
        {format === 'image/png' ? <p className="text-sm text-gray-400">PNG keeps transparency. Its browser encoder has no quality control; resizing or choosing WebP/JPEG may reduce size. Re-saving PNG can make it larger.</p> : <label className="block text-sm">Quality: {quality}%
          <input type="range" min={10} max={100} step={5} value={quality} onChange={(event) => { setQuality(Number(event.target.value)); invalidate(); }} className="mt-2 block min-h-11 w-full accent-blue-500" />
          <span className="block text-xs text-gray-400">Lower quality usually reduces size but may soften details.</span>
        </label>}
        {compress && <>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={resize} onChange={(event) => { setResize(event.target.checked); invalidate(); }} className="h-5 w-5" />Resize to fit within bounds</label>
          {resize && <div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">Maximum width (px)<input type="number" min={1} max={8192} step={1} value={width} onChange={(event) => { setWidth(event.target.value); invalidate(); }} className={field} /></label>
              <label className="text-sm">Maximum height (px)<input type="number" min={1} max={8192} step={1} value={height} onChange={(event) => { setHeight(event.target.value); invalidate(); }} className={field} /></label>
            </div>
            <p className="mt-2 text-xs text-gray-400">Aspect ratio is preserved. Images are never enlarged; actual dimensions may be smaller than these bounds.</p>
          </div>}
        </>}
      </fieldset>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={task.busy} onClick={process}>{compress ? 'Compress image' : 'Convert image'}</button>
        {(source || task.busy || task.error) && <button type="button" className={button} onClick={reset}>{task.busy ? 'Cancel and reset' : 'Reset'}</button>}
      </div>
    </>}
    {!source && (task.busy || task.error) && <div className="mt-5">
      <button type="button" className={button} onClick={reset}>{task.busy ? 'Cancel and reset' : 'Reset'}</button>
    </div>}
    <p role="status" className="mt-4 text-sm text-gray-300">{task.status}</p>
    <p role="alert" className="mt-2 text-sm text-red-300">{task.error}</p>
    {result && change && <div className="mt-5 rounded-lg border border-gray-700 p-4">
      <p className={change.bytes < 0 ? 'text-amber-300' : 'text-emerald-300'}>
        {change.bytes === 0 ? 'The file size is unchanged.' : `${Math.abs(change.percent).toFixed(1)}% ${change.bytes > 0 ? 'smaller' : 'larger'} (${formatBytes(Math.abs(change.bytes))} ${change.bytes > 0 ? 'saved' : 'more'}).`}
      </p>
      {change.bytes < 0 && <p className="mt-2 text-sm text-gray-400">This result is larger than the original. Try lower quality, smaller dimensions in Image Compressor, or another format.</p>}
      <a href={result.url} download={result.name} className={`${primaryButton} mt-3`}>Download image ({formatBytes(result.size)})</a>
    </div>}
  </section>;
}
