import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Mathematics Tools',
  description: 'Arithmetic, percentage, quadratic, calculus, matrix, and statistics calculators for study and everyday math.',
  path: '/mathematics',
});

export default function MathematicsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
