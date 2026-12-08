import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'ROI Calculator',
  description: 'Calculate return on investment percentage and net profit or loss from initial and final values.',
  path: '/finance/roi-calculator',
});

export default function RoiCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
