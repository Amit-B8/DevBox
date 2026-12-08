import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Loan Calculator',
  description: 'Calculate monthly loan payments, total interest, payoff schedule, and savings from extra payments.',
  path: '/finance/loan-calculator',
});

export default function LoanCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
