import Link from 'next/link';
import RelatedTools from '@/components/file-tools/RelatedTools';
import DocumentScanner from '@/components/file-tools/DocumentScanner';
import { createPageMetadata } from '@/lib/site';

export const metadata = createPageMetadata({
  title: 'Document Scanner – Scan Photos to PDF Online',
  description: 'Scan notes, receipts, and documents with your phone camera or webcam. Crop, rotate, adjust contrast, and download a PDF locally in your browser.',
  path: '/research/document-scanner',
});

export default function DocumentScannerPage() {
  return <main className="min-h-screen bg-gray-950 px-4 py-6 text-white sm:px-6">
    <div className="mx-auto max-w-3xl">
      <Link href="/research" className="mb-3 inline-block min-h-11 py-3 text-sm text-blue-400 hover:text-blue-300">&larr; Research &amp; Academic Tools</Link>
      <header className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight">Document Scanner</h1>
        <p className="mt-2 text-sm text-gray-400">Scan a few pages. Make one PDF. Save it or send it.</p>
        <p className="mt-2 text-xs text-emerald-400">Local processing · No uploads or account</p>
      </header>
      <DocumentScanner />
      <details className="mt-5 rounded-xl border border-gray-800 px-4 text-sm text-gray-400">
        <summary className="min-h-11 cursor-pointer py-3 font-medium text-gray-200">Help, privacy &amp; limits</summary>
        <div className="space-y-4 pb-4 leading-relaxed">
          <section><h2 className="font-medium text-gray-200">Scan, review, share</h2>
            <p>Open the camera or choose photos, then tap Add another page to keep scanning. Tap a thumbnail to crop, rotate, or adjust contrast. Arrange the pages and create your PDF, then download it or use Share PDF to choose an email or messaging app.</p></section>
          <section><h2 className="font-medium text-gray-200">Camera access</h2>
            <p>Camera access starts only after you tap Open camera and grant permission. The rear camera is preferred on phones; webcams work too. No microphone is requested. The camera stops after capture, on close, when hidden, and when you leave. Live camera needs HTTPS or desktop localhost; photo uploads are the fallback.</p></section>
          <section><h2 className="font-medium text-gray-200">Photos and quality</h2>
            <p>Use good lighting and hold the camera above a flat page. Cropping is manual; there is no automatic capture, perspective correction, or OCR. JPG, PNG, and WebP are supported; export HEIC as JPG first. Up to 20 pages, 20 MB per photo, 24 megapixels and 8,192 pixels per edge, 60 MB per batch, and 40 MB of prepared photos. Photos are resized to at most 2,000 pixels per edge and re-encoded as JPEG without the original metadata or transparency.</p></section>
          <section><h2 className="font-medium text-gray-200">Your documents stay here</h2>
            <p>Photos and edits stay in this tab, without uploads or persistent browser storage. Download or share before leaving or refreshing. Sharing sends the PDF to an app you select; available apps depend on your device. Downloaded PDFs remain wherever you save them.</p></section>
          <RelatedTools ids={['jpg-to-pdf', 'pdf-combiner', 'pdf-splitter', 'image-compressor']} />
        </div>
      </details>
    </div>
  </main>;
}
