import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Data Anonymizer',
  description: 'Scrub email addresses, US phone numbers, and SSNs from text, JSON, or CSV locally in your browser.',
  path: '/utilities/data-anonymizer',
});

export default function DataAnonymizerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
