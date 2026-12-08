import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Thermal Calculator',
  description: 'Calculate steady-state heat flow (Q = ΔT / R) from temperature difference and thermal resistance.',
  path: '/engineering/mechanical/thermal-calculator',
});

export default function ThermalCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
