'use client';

import { usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { siteConfig } from '@/content/site';

// Active test-taking route uses distraction-free exam chrome; no Footer needed.
const EXAM_TEST_RE = /^\/tre4\/[^/]+\/test$/;

export function Footer() {
  const pathname = usePathname();
  if (EXAM_TEST_RE.test(pathname) || pathname.startsWith('/preview/cinematic')) return null;

  return (
    <footer className={
      pathname === '/' || pathname === '/tre4/daily' || pathname.startsWith('/tre4/topics')
        ? 'cinematic-footer border-t border-slate-300/70 bg-[#ccd7e6]'
        : 'border-t border-slate-200 bg-white'
    }>
      <div className="container py-10 text-sm text-slate-500">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <Image
              src="/branding/gausi-icon-192.png"
              alt="GAUSI"
              width={40}
              height={40}
              sizes="40px"
              className="h-8 w-8 rounded-lg mb-2"
            />
            <div className="font-extrabold text-brand-700 text-base">{siteConfig.name}</div>
            <p className="text-xs text-slate-500 mt-0.5 mb-1 leading-snug">
              {siteConfig.fullForm}
            </p>
            <p className="text-xs font-semibold text-brand-600 tracking-wide mb-3">
              {siteConfig.tagline}
            </p>
            <p className="max-w-xs leading-relaxed text-slate-500 text-sm">
              BPSC TRE 4 के फ्री प्रैक्टिस टेस्ट और पूरे पेपर। हिंदी और English दोनों में।
            </p>
            <p className="mt-3">
              ईमेल:{' '}
              <a href={`mailto:${siteConfig.contact.email}`} className="underline hover:text-slate-900">
                {siteConfig.contact.email}
              </a>
            </p>
            <p className="mt-1">
              फ़ोन:{' '}
              <a href={`tel:+91${siteConfig.contact.phone}`} className="underline hover:text-slate-900">
                {siteConfig.contact.phone}
              </a>
            </p>
          </div>

          <div>
            <div className="font-semibold text-slate-700 mb-3">परीक्षा</div>
            <ul className="space-y-2">
              <li><Link href="/tre4" className="hover:text-slate-900 transition-colors">BPSC TRE 4 Mock Test</Link></li>
              <li><Link href="/tre4/daily" className="hover:text-slate-900 transition-colors">Free Test · फ्री टेस्ट</Link></li>
              <li><Link href="/tre4/topics" className="hover:text-slate-900 transition-colors">Topic Practice · टॉपिक</Link></li>
              <li><Link href="/tre4/history" className="hover:text-slate-900 transition-colors">My Attempts</Link></li>
              <li><Link href="/tre4/revision" className="hover:text-slate-900 transition-colors">Revision</Link></li>
              <li><Link href="/paid" className="hover:text-slate-900 transition-colors">Paid Papers · पेड पेपर</Link></li>
            </ul>
          </div>

          <div>
            <div className="font-semibold text-slate-700 mb-3">जानकारी</div>
            <ul className="space-y-2">
              <li><Link href="/about" className="hover:text-slate-900 transition-colors">हमारे बारे में</Link></li>
              <li><Link href="/contact" className="hover:text-slate-900 transition-colors">संपर्क</Link></li>
              <li><Link href="/privacy" className="hover:text-slate-900 transition-colors">प्राइवेसी पॉलिसी</Link></li>
              <li><Link href="/terms" className="hover:text-slate-900 transition-colors">नियम</Link></li>
              <li><Link href="/refund" className="hover:text-slate-900 transition-colors">रिफंड पॉलिसी</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-300/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
          <p>&copy; {new Date().getFullYear()} {siteConfig.name}. सर्वाधिकार सुरक्षित।</p>
          <p>प्रश्न केवल अभ्यास के लिए हैं।</p>
        </div>
      </div>
    </footer>
  );
}
