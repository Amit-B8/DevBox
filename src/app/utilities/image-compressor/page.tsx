import type { Metadata } from 'next';
import { siteConfig } from '@/lib/site';
import FileToolPage from '@/components/file-tools/FileToolPage';
import ImageProcessor from '@/components/file-tools/ImageProcessor';

const title = 'Image Compressor – Compress Images Online | DevBox';
const description = 'Reduce image file size with JPEG or WebP quality controls and optional resizing. Compare original and output sizes, preview, and download locally.';
const url = `${siteConfig.siteUrl.replace(/\/$/, '')}/utilities/image-compressor/`;
export const metadata: Metadata = {
  title: { absolute: title }, description, alternates: { canonical: url },
  openGraph: { title, description, url, siteName: siteConfig.siteName, locale: 'en_US', type: 'website' },
};

export default function ImageCompressorPage() {
  return <FileToolPage title="Image Compressor" intro="Adjust image quality or dimensions, then compare the actual file size before downloading." category="utilities"
    explanation="Prepare a photo for a form, email, or website by adjusting JPEG or WebP quality and optionally reducing its dimensions. The result shows bytes and percentage saved—or added—so you can decide whether to keep it."
    steps={['Choose one JPEG, PNG, or WebP image and review its dimensions and original size.', 'Choose the output format. For JPEG or WebP, set quality; optionally set maximum width and height.', 'Compress the image, compare the preview and size, and download if the result suits your needs.']}
    notes="JPEG and WebP support lossy quality controls in the browser. PNG does not use this quality slider: it is re-encoded without lossy quality adjustment, though resizing changes pixels. JPEG flattens transparent areas to white; PNG and WebP preserve transparency. Animated inputs become still images, and original image metadata is not retained."
    faqs={[
      { question: 'Why is the compressed image larger?', answer: 'An image may already be efficiently compressed. Changing format or re-encoding at a higher quality can increase size. Try lower quality, smaller dimensions, or keep the original.' },
      { question: 'How do I compress a transparent PNG?', answer: 'Try WebP to retain transparency while adjusting quality, or resize the PNG. Browser canvas does not provide a PNG quality slider or a dedicated lossless PNG optimizer.' },
      { question: 'Can I choose an exact target file size?', answer: 'No. The tool reports the actual output size after each attempt. Adjust quality or dimensions and try again if you need to meet an upload limit.' },
      { question: 'Will resizing distort my image?', answer: 'No. Width and height are maximum bounds. The image keeps its aspect ratio and is never enlarged.' },
    ]} related={['image-converter', 'jpg-to-pdf', 'pdf-combiner']}><ImageProcessor mode="compress" /></FileToolPage>;
}
