import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/site';

export const metadata: Metadata = createPageMetadata({
  title: 'Subscription Tracker',
  description: 'Track recurring subscriptions, upcoming renewal dates, monthly equivalents, and cancellation savings locally.',
  path: '/finance/subscription-tracker',
});

export default function SubscriptionTrackerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
