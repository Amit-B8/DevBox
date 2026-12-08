import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'HEX / RGB Color Converter',
  description: 'Convert between HEX color codes and RGB values with live color preview and palette presets.',
  path: '/creative/color-converter',
});

export default function ColorConverterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
