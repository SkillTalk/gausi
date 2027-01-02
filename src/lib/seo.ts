import type { Metadata } from 'next';
import { siteConfig } from '@/content/site';

type PageSeo = {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
};

export function pageMetadata({ title, description, path, absoluteTitle = false }: PageSeo): Metadata {
  const fullTitle = absoluteTitle || title.includes('| GAUSI') ? title : `${title} | GAUSI`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'hi_IN',
      url: path,
      siteName: siteConfig.name,
      title: fullTitle,
      description,
      images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: fullTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [siteConfig.ogImage],
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  const base = siteConfig.url.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${base}${item.path}`,
    })),
  };
}
