import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Compound Interest Calculator',
  description: 'Project savings growth with a starting balance, monthly contributions, and annual breakdown.',
  path: '/finance/compound-interest',
});

export default function CompoundInterestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
