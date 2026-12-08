import type { Metadata } from 'next';

export const siteConfig = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://devbox-bem.pages.dev',
  siteName: 'DevBox',
  defaultDescription:
    'DevBox is a searchable utility suite for developers, engineers, medical, finance, and research workflows.',
};

export const getBaseUrl = () => new URL(siteConfig.siteUrl);

export function createPageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const normalizedPath = path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;
  return {
    title,
    description,
    alternates: { canonical: normalizedPath },
    openGraph: {
      title: `${title} | DevBox`,
      description,
      url: normalizedPath,
      siteName: siteConfig.siteName,
      locale: 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title: `${title} | ${siteConfig.siteName}`,
      description,
    },
  };
}
