import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'IOL Power & Focal Length Calculator',
  description: 'Estimate approximate intraocular lens power and focal length for ophthalmology research reference.',
  path: '/medical/iol-power',
});

export default function IolPowerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
