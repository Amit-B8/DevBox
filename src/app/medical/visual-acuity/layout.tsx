import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Visual Acuity Converter',
  description: 'Convert between Snellen fractions and LogMAR visual acuity values with a quick reference chart.',
  path: '/medical/visual-acuity',
});

export default function VisualAcuityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
