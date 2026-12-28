import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'JSON to Markdown Converter',
  description: 'Convert JSON payloads into a fenced JSON Markdown code block and back losslessly in your browser.',
  path: '/engineering/json-markdown',
});

export default function JsonMarkdownLayout({ children }: { children: React.ReactNode }) {
  return children;
}
