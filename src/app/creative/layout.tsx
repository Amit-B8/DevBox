import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Creative Tools',
  description: 'Color formatting and design utilities for web and digital asset workflows.',
  path: '/creative',
});

export default function CreativeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
