import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'General Utilities',
  description: 'Text analysis, image conversion and compression, password generation, and PII anonymization in your browser.',
  path: '/utilities',
});

export default function UtilitiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
