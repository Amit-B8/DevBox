import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Engineering Unit Converter',
  description: 'Convert between metric and imperial units for length, mass, temperature, and volume.',
  path: '/engineering/mechanical/unit-converter',
});

export default function UnitConverterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
