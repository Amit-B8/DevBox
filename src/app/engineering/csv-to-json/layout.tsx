import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'CSV to JSON Converter',
  description: 'Convert CSV spreadsheet text with quoted commas, escapes, and multiline fields into JSON arrays locally.',
  path: '/engineering/csv-to-json',
});

export default function CsvToJsonLayout({ children }: { children: React.ReactNode }) {
  return children;
}
