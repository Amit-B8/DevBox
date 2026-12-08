import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Basic Calculator',
  description: 'Perform quick arithmetic with keyboard-friendly buttons for everyday calculations.',
  path: '/mathematics/basic-calculator',
});

export default function BasicCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
