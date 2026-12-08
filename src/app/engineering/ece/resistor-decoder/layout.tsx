import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Resistor Color Decoder',
  description: 'Decode 4-band resistor color codes to calculate resistance in ohms, tolerance, and min-max range.',
  path: '/engineering/ece/resistor-decoder',
});

export default function ResistorDecoderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
