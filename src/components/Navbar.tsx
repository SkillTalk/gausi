'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Route } from 'next';
import { siteConfig } from '@/content/site';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useStudentAuth } from '@/components/auth/StudentAuthProvider';

const mobileMenuItems: { href: Route; label: string }[] = [
  { href: '/', label: 'Home' },
  { href: '/tre4', label: 'TRE 4 Mock Test' },
  { href: '/tre4/topics', label: 'Topics' },
  { href: '/tre4/subjects', label: 'Subjects' },
  { href: '/tre4/daily', label: 'Free Test' },
  { href: '/tre4/history', label: 'My Attempts' },
  { href: '/paid', label: 'Paid Papers' },
];

/**
 * The active test-taking route uses its own ExamHeader chrome.
 * Suppress the public Navbar there to give back vertical space and remove
 * distractions. Only this route is excluded; all other pages keep the Navbar.
 */
const EXAM_TEST_RE = /^\/tre4\/[^/]+\/test$/;

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const menuRef = useRef<HTMLDivElement>(null);
  const isExamTest = EXAM_TEST_RE.test(pathname);
  const isCinematicDemo = pathname.startsWith('/preview/cinematic');
  const isCinematicPage = !isExamTest && !isCinematicDemo;
  const { theme, setTheme } = useTheme();
  const { user, ready, logout } = useStudentAuth();
  const loginHref = (
    pathname.startsWith('/login')
      ? '/login'
      : `/login?next=${encodeURIComponent(pathname || '/')}`
  ) as Route;
  const accountLabel = !ready ? '…' : user ? 'मेरे पेपर' : 'साइन इन';

  // Close menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Close on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  // Prevent body scroll when menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  // Suppress the public site nav on the active exam page — all hooks must run
  // above this return to satisfy the Rules of Hooks.
  if (isExamTest || isCinematicDemo) return null;

  return (
    <header
      ref={menuRef}
      className={`sticky top-0 z-40 border-b shadow-sm backdrop-blur ${
        isCinematicPage ? 'cinematic-chrome' : 'border-slate-200 bg-white/95'
      }`}
    >
      <div className="container flex h-14 sm:h-16 items-center justify-between">
        {/* Logo — square icon on mobile, horizontal logo on desktop */}
        <Link href="/" className="flex items-center shrink-0" aria-label="GAUSI — Home">
          {/* Mobile: square icon (compact, no text) */}
                  <Image
                    src="/branding/gausi-icon-192.png"
                    alt="GAUSI"
                    width={44}
                    height={44}
                    sizes="44px"
                    className="md:hidden h-9 w-9 rounded-xl"
                    priority
                  />
                  {/* Desktop: full horizontal logo */}
                  <Image
                    src="/branding/gausi-logo-navbar.png"
                    alt="GAUSI — Government Aspirants' Unified Study Institute"
                    width={240}
                    height={120}
                    sizes="(max-width: 767px) 0px, 200px"
                    className="cinematic-logo-desktop hidden md:block h-11 w-auto"
                  />
        </Link>

        {/* Desktop nav — hidden below md */}
        <nav
          className="hidden md:flex items-center gap-4 text-sm font-medium"
          aria-label="Main navigation"
        >
          {siteConfig.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-slate-600 hover:text-brand-700 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {ready && user ? (
            <div className="hidden md:flex items-center gap-2 min-w-0">
              <Link
                href={'/paid/mine' as Route}
                className={`text-xs font-semibold ${
                  isCinematicPage && theme === 'dark' ? 'text-slate-100' : 'text-slate-700'
                }`}
              >
                मेरे पेपर
              </Link>
              <span
                className={`max-w-[9rem] truncate text-xs font-semibold ${
                  isCinematicPage && theme === 'dark' ? 'text-slate-100' : 'text-slate-700'
                }`}
                title={user.email}
              >
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="btn-secondary text-sm py-2"
              >
                लॉगआउट
              </button>
            </div>
          ) : ready ? (
            <Link href={loginHref} className="btn-secondary !hidden text-sm py-2 md:!inline-flex">
              साइन इन
            </Link>
          ) : null}
          {isCinematicPage && (
            <div className="inline-flex rounded-full border border-slate-300/70 p-0.5 text-xs font-semibold" role="group" aria-label="Display mode">
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme('dark')}
                className={`rounded-full px-2.5 py-1 ${theme === 'dark' ? 'bg-white !text-slate-900' : 'text-slate-700'}`}
              >
                Dark
              </button>
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => setTheme('light')}
                className={`rounded-full px-2.5 py-1 ${theme === 'light' ? 'bg-slate-900 !text-white' : '!text-white'}`}
              >
                Normal
              </button>
            </div>
          )}
          {/* Desktop CTAs — hidden below md */}
          <Link
            href={siteConfig.cta.primary.href}
            className="btn-primary !hidden text-sm py-2 md:!inline-flex"
          >
            {siteConfig.cta.primary.label}
          </Link>

          <Link
            href={user ? ('/paid/mine' as Route) : loginHref}
            className={`md:hidden inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
              isCinematicPage && theme === 'dark'
                ? 'bg-white/10 text-white'
                : 'bg-slate-100 text-slate-800'
            }`}
          >
            {accountLabel}
          </Link>

          {/* Mobile hamburger — visible below md only */}
          <button
            type="button"
            aria-label={menuOpen ? 'मेनू बंद करें' : 'मेनू खोलें'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
            className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${
              isCinematicPage && theme === 'dark'
                ? 'text-white hover:bg-white/10'
                : 'text-slate-600 hover:text-brand-700 hover:bg-slate-100'
            }`}
          >
            {menuOpen ? (
              /* X icon */
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ) : (
              /* Hamburger icon */
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <div
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className={`md:hidden border-t shadow-lg ${
            isCinematicPage && theme === 'dark'
              ? 'border-white/10 bg-[#05070d]'
              : 'border-slate-100 bg-white'
          }`}
        >
          <nav className="container py-3 flex flex-col gap-0.5" aria-label="Mobile navigation">
            <div
              className={`mb-2 rounded-xl px-3 py-3 ${
                isCinematicPage && theme === 'dark' ? 'bg-white/10' : 'bg-slate-50'
              }`}
            >
              {!ready ? (
                <p className="text-sm text-slate-500">खाता जाँच रहे हैं…</p>
              ) : user ? (
                <>
                  <p className={`text-xs font-semibold ${isCinematicPage && theme === 'dark' ? 'text-slate-300' : 'text-slate-500'}`}>
                    साइन इन
                  </p>
                  <p className={`mt-1 break-all text-sm font-semibold ${isCinematicPage && theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    {user.email}
                  </p>
                  <Link
                    href={'/paid/mine' as Route}
                    onClick={() => setMenuOpen(false)}
                    className="mt-3 block w-full text-center btn-primary text-sm py-2.5"
                  >
                    मेरे पेपर देखें
                  </Link>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="mt-2 w-full btn-secondary text-sm py-2.5"
                  >
                    लॉगआउट
                  </button>
                </>
              ) : (
                <>
                  <p className={`text-sm font-semibold ${isCinematicPage && theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    आप साइन इन नहीं हैं
                  </p>
                  <Link
                    href={loginHref}
                    onClick={() => setMenuOpen(false)}
                    className="mt-3 block w-full text-center btn-primary text-sm py-2.5"
                  >
                    साइन इन करें
                  </Link>
                </>
              )}
            </div>
            {ready && user ? (
              <Link
                href={'/paid/mine' as Route}
                onClick={() => setMenuOpen(false)}
                className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname === '/paid/mine'
                    ? isCinematicPage && theme === 'dark'
                      ? 'bg-white/10 text-white'
                      : 'bg-brand-50 text-brand-700'
                    : isCinematicPage && theme === 'dark'
                      ? 'text-slate-100 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-brand-700'
                }`}
              >
                मेरे पेपर
              </Link>
            ) : null}
            {mobileMenuItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname === item.href
                    ? isCinematicPage && theme === 'dark'
                      ? 'bg-white/10 text-white'
                      : 'bg-brand-50 text-brand-700'
                    : isCinematicPage && theme === 'dark'
                      ? 'text-slate-100 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-brand-700'
                }`}
              >
                {item.label}
              </Link>
            ))}

            {/* Primary CTA */}
            <div className="pt-2 pb-1">
              <Link
                href={siteConfig.cta.primary.href}
                onClick={() => setMenuOpen(false)}
                className="block w-full text-center btn-primary text-sm py-2.5"
              >
                {siteConfig.cta.primary.label}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
