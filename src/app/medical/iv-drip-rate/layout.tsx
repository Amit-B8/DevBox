import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'IV Drip Rate Calculator',
  description: 'Calculate IV infusion rates in mL/hr and drops per minute (gtt/min) from volume, duration, and drop factor.',
  path: '/medical/iv-drip-rate',
});

export default function IvDripRateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
