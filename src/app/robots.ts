import { MetadataRoute } from 'next';
import { siteConfig } from '@/content/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/admin',
        '/admin/',
        '/preview/',
        '/tre4/*/test',
        '/tre4/*/result',
        '/tre4/history',
        '/tre4/revision',
        '/paid/return',
        '/login',
        '/paid/mine',
      ],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
