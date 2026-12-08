import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Base Converter',
  description: 'Convert integers in real time between decimal, hexadecimal, binary, and octal number systems.',
  path: '/engineering/base-converter',
});

export default function BaseConverterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
