import type { Metadata } from 'next';
import { siteConfig } from '@/lib/site';
import FileToolPage from '@/components/file-tools/FileToolPage';
import PdfSplitter from '@/components/file-tools/PdfSplitter';

const title = 'PDF Splitter – Split PDF Files Online for Free | DevBox';
const description = 'Extract selected pages or split each PDF page into a separate file. Choose page ranges and download a PDF or ZIP, with local browser processing.';
const url = `${siteConfig.siteUrl.replace(/\/$/, '')}/research/pdf-splitter/`;
export const metadata: Metadata = {
  title: { absolute: title }, description, alternates: { canonical: url },
  openGraph: { title, description, url, siteName: siteConfig.siteName, locale: 'en_US', type: 'website' },
};

export default function PdfSplitterPage() {
  return <FileToolPage title="PDF Splitter" intro="Extract the pages you need into one PDF, or separate every page into a ZIP of individual PDFs." category="research"
    explanation="Keep a chapter, remove unwanted pages, or separate a report into individual page files. PDF Splitter copies selected pages into new documents; your original file stays unchanged."
    steps={['Choose or drop one PDF and check its page count.', 'Enter pages such as 1-3,5,8-10, then extract. Alternatively, choose Split every page into ZIP.', 'Download the result. Open the PDF, or extract the ZIP to access the individual page files.']}
    notes="Use an unlocked PDF up to 50 MB and 500 pages. Split-all is limited to 200 pages and 100 MB of output because separate files can duplicate shared resources. Page content is copied, but document-level bookmarks, digital signatures, attachments, and interactive forms are not guaranteed to carry over."
    faqs={[
      { question: 'Can I extract pages in a different order?', answer: 'Yes. Enter 5,1-3 to put page 5 first, followed by pages 1 through 3. Repeated or overlapping page selections include each page only once.' },
      { question: 'Why can’t I open a password-protected PDF?', answer: 'Encrypted PDFs are not supported. Use an unlocked copy that you have permission to access; this tool does not remove passwords.' },
      { question: 'Does splitting reduce the PDF’s quality?', answer: 'The tool copies PDF pages rather than taking screenshots. It does not intentionally lower image resolution, but advanced document features may not survive; check the result before sharing.' },
      { question: 'Can I split a PDF for free without uploading it?', answer: 'Yes. No sign-up or payment is required, and the PDF is processed locally in your browser.' },
    ]} related={['pdf-combiner', 'jpg-to-pdf', 'image-compressor']}><PdfSplitter /></FileToolPage>;
}
