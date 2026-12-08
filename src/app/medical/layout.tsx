import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Medical Tools',
  description: 'Reference calculators and converters for ophthalmology, nursing, and perioperative workflows.',
  path: '/medical',
});

export default function MedicalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
