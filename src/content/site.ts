import type { Route } from 'next';

export const siteConfig = {
  name: 'GAUSI',
  fullForm: "Government Aspirants' Unified Study Institute",
  tagline: 'Learn • Practice • Succeed',
  description:
    'BPSC TRE 4 mock test for Bihar teacher exam. Free practice and paid full papers: 150 questions, 150 marks, 150 minutes. Hindi and English.',
  url: 'https://www.gausidigital.com',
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
    { href: '/' as Route, label: 'Home' },
    { href: '/tre4' as Route, label: 'TRE 4 Mock Test' },
    { href: '/tre4/topics' as Route, label: 'Topics' },
    { href: '/tre4/subjects' as Route, label: 'Subjects' },
    { href: '/tre4/daily' as Route, label: 'Free Test' },
    { href: '/paid' as Route, label: 'Paid Papers' },
  ],
  cta: {
    primary: { href: '/tre4/daily' as Route, label: 'Free Test' },
    secondary: { href: '/tre4/topics' as Route, label: 'Topics' },
  },
} as const;
