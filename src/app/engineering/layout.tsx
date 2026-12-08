import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Engineering Tools',
  description: 'Computer science, electrical, embedded, and mechanical engineering converters, decoders, and calculators.',
  path: '/engineering',
});

export default function EngineeringLayout({ children }: { children: React.ReactNode }) {
  return children;
}
