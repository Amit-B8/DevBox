import FileToolPage from '@/components/file-tools/FileToolPage';
import DocumentScanner from '@/components/file-tools/DocumentScanner';
import { createPageMetadata } from '@/lib/site';

export const metadata = createPageMetadata({
  title: 'Document Scanner – Scan Photos to PDF Online',
  description: 'Scan notes, receipts, and documents with your phone camera or webcam. Crop, rotate, adjust contrast, and download a PDF locally in your browser.',
  path: '/research/document-scanner',
});

export default function DocumentScannerPage() {
  return <FileToolPage title="Document Scanner" category="research"
    intro="Turn photos of notes, receipts, and forms into a PDF. Use your phone camera, a webcam, or existing photos."
    explanation="Capture one page at a time, crop away the background, and arrange your pages into one document. Review the preview before saving: document contrast can improve readability, but it cannot recover blurred or missing text."
    steps={[
      'Tap Open camera and allow camera access, or choose existing document photos. Capture in good light with the page as flat as possible.',
      'Edit each page to trim edges, rotate it, or choose grayscale or document contrast. Save the edits and arrange pages with Move up and Move down.',
      'Choose a page size and file name, then create and download the PDF before leaving the page.',
    ]}
    notes="Manual cropping only: automatic edge detection, perspective correction, OCR, and searchable text are not included. Supports JPEG, PNG, and WebP; convert HEIC photos to JPG first. Up to 20 pages, 20 MB and 24 megapixels per input photo, 60 MB per upload batch, and 40 MB of prepared photos. Photos are resized to a maximum 2,000-pixel edge and re-encoded as JPEG; original metadata and transparency are not preserved."
    faqs={[
      { question: 'Does the camera work on a computer?', answer: 'Yes, if your browser supports camera access and a webcam is available. The rear camera is preferred on phones, and Switch camera requests the other direction when supported. Uploading photos works without a camera.' },
      { question: 'When does DevBox access my camera?', answer: 'Only after you tap Open camera and your browser grants permission. No microphone access is requested. The camera stops after capturing, when closed, when the tab is hidden, or when you leave the tool. Camera permissions can be changed in your browser settings.' },
      { question: 'Why does the camera not open on my phone?', answer: 'Live camera access needs HTTPS and browser permission. Desktop localhost works for development; a plain HTTP address on your Wi-Fi network usually does not. Use an HTTPS preview for phone testing, or upload photos instead.' },
      { question: 'Are my scans saved anywhere?', answer: 'Photos, edits, and the PDF stay in this browser tab and are not uploaded or saved in browser storage. Download your PDF before refreshing or leaving. Clearing pages releases the working images; it does not delete a PDF you already downloaded.' },
    ]} related={['jpg-to-pdf', 'pdf-combiner', 'pdf-splitter', 'image-compressor']}>
    <DocumentScanner />
  </FileToolPage>;
}
