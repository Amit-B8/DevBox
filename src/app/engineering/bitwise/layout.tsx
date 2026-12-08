import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Bitwise Calculator',
  description: 'Perform 32-bit AND, OR, XOR, NOT, left shift, and right shift operations with decimal, binary, and hex output.',
  path: '/engineering/bitwise',
});

export default function BitwiseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
