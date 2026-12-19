'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { canShareScan, isShareCancelled, scanFilename } from '@/lib/scan-sharing';
import { formatBytes } from '@/lib/file-tools';
import { button, primaryButton } from './styles';

export default function ScanPdfActions({ blob, url, name }: { blob: Blob; url: string; name: string }) {
  const file = useMemo(() => new File([blob], scanFilename(name), { type: 'application/pdf' }), [blob, name]);
  const supported = typeof navigator !== 'undefined' && canShareScan(file, navigator);
  const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState(false);
  const inFlight = useRef(false);

  async function share() {
    if (inFlight.current) return;
    if (!canShareScan(file, navigator)) {
      setNotice('File sharing is unavailable here. Download the PDF, then attach it in your email app.');
      return;
    }
    inFlight.current = true;
    setSharing(true);
    setNotice('Choose Mail, Gmail, Messages, or another app in the share sheet.');
    try {
      // Keep this call in the click gesture: building the PDF here would lose user activation.
      await navigator.share({ files: [file], title: file.name });
      setNotice('Share sheet closed. Your PDF is still available below.');
    } catch (error) {
      setNotice(isShareCancelled(error)
        ? 'Sharing canceled. Your PDF is still ready.'
        : 'Could not open file sharing. Try again, or download the PDF and attach it manually.');
    } finally { inFlight.current = false; setSharing(false); }
  }

  return <section aria-label="Save or share your PDF" className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
    <h2 id="scan-delivery-title" tabIndex={-1} className="font-semibold text-emerald-200">Your PDF is ready</h2>
    <p className="mt-1 break-all text-sm text-gray-300">{file.name} · {formatBytes(file.size)}</p>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <button type="button" className={`${primaryButton} gap-2`} disabled={sharing} onClick={() => void share()}>
        <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />{sharing ? 'Opening share sheet…' : 'Share PDF'}
      </button>
      <a href={url} download={file.name} target="_blank" rel="noopener noreferrer" className={`${button} gap-2`}
        onClick={() => setNotice('Download requested. Check your browser downloads. If a PDF preview opens, use its Share or Save option; this scan stays in the original tab.')}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />Download PDF
      </a>
    </div>
    <p className="mt-3 text-sm text-gray-300">{supported
      ? 'To email this PDF, tap Share PDF and choose Mail or Gmail.'
      : 'File sharing is unavailable in this browser. To email, download the PDF and attach it manually.'}</p>
    <p role="status" aria-live="polite" className="mt-2 text-sm text-gray-300">{notice}</p>
    <details className="mt-3 text-sm text-gray-400">
      <summary className="min-h-11 cursor-pointer py-3 text-gray-300">PDF opened in a preview?</summary>
      <p>On iPhone or iPad, use the preview&apos;s Share button, then Save to Files or a mail app. On Android, look for Download or Share. Return to this tab to keep working. DevBox cannot confirm where your browser saves a file.</p>
    </details>
  </section>;
}
