import type { Metadata } from 'next';
import { siteConfig } from '@/lib/site';
import FileToolPage from '@/components/file-tools/FileToolPage';
import ImagesToPdf from '@/components/file-tools/ImagesToPdf';

const title = 'JPG to PDF Converter – Convert Images to PDF Online | DevBox';
const description = 'Combine JPG, PNG, or WebP images into one PDF. Reorder images, choose A4 or Letter pages, and download your document without uploading files.';
const url = `${siteConfig.siteUrl.replace(/\/$/, '')}/research/jpg-to-pdf/`;
export const metadata: Metadata = {
  title: { absolute: title }, description, alternates: { canonical: url },
  openGraph: { title, description, url, siteName: siteConfig.siteName, locale: 'en_US', type: 'website' },
};

export default function JpgToPdfPage() {
  return <FileToolPage title="JPG to PDF Converter" intro="Turn JPG, PNG, and WebP images into a single PDF, with one image per page in the order you choose." category="research"
    explanation="Combine photos of notes, scanned receipts, or image exports into one document. Preview and reorder your images before creating a PDF for downloading or printing."
    steps={['Add up to 20 JPG, PNG, or WebP images. You can add more in batches.', 'Use Move up, Move down, and Remove to arrange the pages. Choose page size and orientation.', 'Click Create PDF, wait for processing to finish, and download the document.']}
    notes="A4 and US Letter pages have 24-point margins. Fit to image uses the image dimensions at 96 pixels per inch with no margin. Automatic orientation follows each image. All images are re-encoded as high-quality JPEG with a white background; transparency, animation, and original image metadata are not preserved. No OCR is performed."
    faqs={[
      { question: 'Can I mix JPG and PNG images?', answer: 'Yes. JPEG, PNG, and browser-readable WebP images can be combined in one PDF. The visible list determines the page order.' },
      { question: 'Will photos be stretched or cropped?', answer: 'No. Images keep their aspect ratio and are centered within each page. Fixed orientation may leave extra white space around an image.' },
      { question: 'Why is a large image rejected?', answer: 'Limits help control browser memory: 20 MB per file, 24 megapixels and 8,192 pixels per edge; 60 MB and 80 megapixels across the full list. Resize large photos with Image Compressor first.' },
      { question: 'Can I search text in the finished PDF?', answer: 'The PDF contains images, not recognized text. Text visible in a photo is not made searchable by this tool.' },
    ]} related={['document-scanner', 'pdf-combiner', 'pdf-splitter', 'image-converter', 'image-compressor']}><ImagesToPdf /></FileToolPage>;
}
