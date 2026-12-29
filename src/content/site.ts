import type { Route } from 'next';

export const siteConfig = {
  name: 'GAUSI',
  fullForm: "Government Aspirants' Unified Study Institute",
  tagline: 'Learn • Practice • Succeed',
  description:
    'BPSC TRE 4 mock test for Bihar teacher exam. Free practice and paid full papers: 150 questions, 150 marks, 150 minutes. Hindi and English.',
  url: 'https://gausidigital.com',
  ogImage: '/og-image.png',
  contact: {
    email: 'hello@gausidigital.com',
    phone: '7070897108',
    location: 'Bihar, India',
  },
  social: {
    twitter: '#',
    linkedin: '#',
  },
  nav: [
    { href: '/' as Route, label: 'होम' },
    { href: '/tre4' as Route, label: 'BPSC TRE 4' },
    { href: '/tre4/topics' as Route, label: 'टॉपिक' },
    { href: '/tre4/daily' as Route, label: 'फ्री टेस्ट' },
    { href: '/paid' as Route, label: 'पेड पेपर' },
  ],
  cta: {
    primary: { href: '/tre4/daily' as Route, label: 'फ्री टेस्ट' },
    secondary: { href: '/tre4/topics' as Route, label: 'टॉपिक देखें' },
  },
} as const;
