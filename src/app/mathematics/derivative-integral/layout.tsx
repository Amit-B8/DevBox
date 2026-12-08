import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Derivative & Integral Explorer',
  description: 'Estimate expression values, numerical derivatives, and definite integrals from 0 to x.',
  path: '/mathematics/derivative-integral',
});

export default function DerivativeIntegralLayout({ children }: { children: React.ReactNode }) {
  return children;
}
