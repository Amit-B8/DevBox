import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Body Surface Area Calculator',
  description: 'Estimate body surface area (m²) using the Mosteller formula for clinical reference workflows.',
  path: '/medical/bsa-calculator',
});

export default function BsaCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
