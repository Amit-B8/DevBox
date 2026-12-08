import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'JSON to Markdown Converter',
  description: 'Convert JSON payloads into formatted Markdown tables and parse Markdown tables back into JSON.',
  path: '/engineering/json-markdown',
});

export default function JsonMarkdownLayout({ children }: { children: React.ReactNode }) {
  return children;
}
