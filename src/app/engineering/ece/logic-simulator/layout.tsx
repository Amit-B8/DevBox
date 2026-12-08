import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Logic Gate Simulator',
  description: 'Simulate AND, OR, NAND, NOR, and XOR digital logic gates interactively with live truth tables.',
  path: '/engineering/ece/logic-simulator',
});

export default function LogicSimulatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
