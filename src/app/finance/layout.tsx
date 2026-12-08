import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Finance Tools',
  description: 'Calculate mortgages, loans, compound growth, ROI, student budgets, and recurring subscriptions.',
  path: '/finance',
});

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
