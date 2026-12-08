import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Matrix Math Tool',
  description: 'Add, subtract, transpose, and compute determinants for 2x2 matrices in your browser.',
  path: '/mathematics/matrix-math',
});

export default function MatrixMathLayout({ children }: { children: React.ReactNode }) {
  return children;
}
