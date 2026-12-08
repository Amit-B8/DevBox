import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'JWT Inspector',
  description: 'Decode and inspect JSON Web Token headers, payloads, and signatures locally in your browser.',
  path: '/engineering/jwt-inspector',
});

export default function JwtInspectorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
