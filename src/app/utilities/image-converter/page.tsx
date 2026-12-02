import type { Metadata } from 'next';
import { siteConfig } from '@/lib/site';
import FileToolPage from '@/components/file-tools/FileToolPage';
import ImageProcessor from '@/components/file-tools/ImageProcessor';

const title = 'Image Converter – Convert JPG, PNG and WebP Online | DevBox';
const description = 'Convert PNG to JPG, WebP to PNG, or JPG to WebP in your browser. Preview the result, choose output quality, and download without uploading your image.';
const url = `${siteConfig.siteUrl.replace(/\/$/, '')}/utilities/image-converter/`;
export const metadata: Metadata = {
  title: { absolute: title }, description, alternates: { canonical: url },
  openGraph: { title, description, url, siteName: siteConfig.siteName, locale: 'en_US', type: 'website' },
};

export default function ImageConverterPage() {
  return <FileToolPage title="Image Converter" intro="Convert between JPEG, PNG, and WebP. Preview the original and converted image before saving." category="utilities"
    explanation="Change an image format to suit your next task: convert a WebP image to PNG for editing, a PNG to JPG for a photo upload, or a JPG to WebP for a website. PNG-to-JPG conversion remains available at this same address."
    steps={['Choose or drop one JPEG, PNG, or WebP image. The tool identifies its input format.', 'Choose the output format and, for JPEG or WebP, the quality setting.', 'Click Convert image, review the result, and download. Reset to work with another image.']}
    notes="JPEG uses a white background for transparent pixels. PNG and WebP preserve transparency. PNG has no browser quality slider, and converting an already lossy image to PNG cannot restore lost detail. Image dimensions stay the same. Animated inputs become still images, and original image metadata is not preserved."
    faqs={[
      { question: 'Can I still convert PNG to JPG?', answer: 'Yes. Upload a PNG and leave JPEG selected. Transparent areas become white, as in the previous converter.' },
      { question: 'Can I convert WebP to PNG?', answer: 'Yes, if your browser can decode the WebP image. Choose PNG as the output to retain transparency.' },
      { question: 'Why does the file size change?', answer: 'Formats and encoders store images differently. A format change may increase or decrease size. Use Image Compressor if you also need to reduce dimensions.' },
      { question: 'Does the tool support HEIC or SVG?', answer: 'No. The accepted formats are JPEG, PNG, and WebP. Export other formats to one of these before using this tool.' },
    ]} related={['image-compressor', 'jpg-to-pdf', 'pdf-combiner']}><ImageProcessor mode="convert" /></FileToolPage>;
}
