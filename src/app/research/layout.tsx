import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Research & Academic Tools',
  description: 'Browser-local PDF combiner, PDF splitter, and image-to-PDF utilities for reports and academic documents.',
  path: '/research',
});

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
