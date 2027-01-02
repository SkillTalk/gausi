import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { siteConfig } from '@/content/site';
import { PageTransition } from '@/components/PageTransition';
import { Analytics } from '@/components/Analytics';
import { ThemeProvider, THEME_BOOTSTRAP } from '@/components/theme/ThemeProvider';
import { PublicCinematicShell } from '@/components/home/PublicCinematicShell';
import { StudentAuthProvider } from '@/components/auth/StudentAuthProvider';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '700'],
  display: 'swap',
  variable: '--font-devanagari',
});

// Correct Next.js App Router viewport export — keeps width=device-width,
// initial-scale=1 so the page fits the physical screen width on first load.
// viewport-fit=cover enables env(safe-area-inset-*) on notched iPhones.
// We intentionally omit maximum-scale / user-scalable to preserve accessibility.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: 'BPSC TRE 4 Mock Test | GAUSI',
    template: '%s | GAUSI',
  },
  description: siteConfig.description,
  keywords: [
    'BPSC TRE 4',
    'TRE 4 mock test',
    'BPSC TRE 4 full paper',
    'बिहार शिक्षक भर्ती',
    'TRE 4 मॉक टेस्ट',
    'Bihar teacher exam',
  ],
  openGraph: {
    type: 'website',
    locale: 'hi_IN',
    url: siteConfig.url,
    siteName: 'GAUSI',
    title: 'BPSC TRE 4 Mock Test | GAUSI',
    description: siteConfig.description,
    images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: 'GAUSI BPSC TRE 4 Mock Test' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BPSC TRE 4 Mock Test | GAUSI',
    description: siteConfig.description,
    images: [siteConfig.ogImage],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const orgLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: `GAUSI — ${siteConfig.fullForm}`,
    alternateName: 'GAUSI',
    url: siteConfig.url,
    description: siteConfig.description,
    areaServed: { '@type': 'State', name: 'Bihar' },
    knowsAbout: ['BPSC TRE 4', 'Bihar teacher recruitment'],
  };
  const siteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'GAUSI BPSC TRE 4 Mock Test',
    url: siteConfig.url,
    inLanguage: ['hi', 'en'],
    description: siteConfig.description,
  };

  return (
    <html lang="hi" data-theme="light" suppressHydrationWarning>
      <body className={`${inter.variable} ${notoDevanagari.variable}`}>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <ThemeProvider>
        <StudentAuthProvider>
        <Analytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteLd) }}
        />
        <Navbar />
        <main className="min-h-screen">
          <PageTransition>
            <PublicCinematicShell>{children}</PublicCinematicShell>
          </PageTransition>
        </main>
        <Footer />
        </StudentAuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
