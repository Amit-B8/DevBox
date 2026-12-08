import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Text Analyzer',
  description: 'Count words, characters, paragraphs, and reading time, and clean or transform text locally in your browser.',
  path: '/utilities/text-analyzer',
});

export default function TextAnalyzerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
