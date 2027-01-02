import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My Papers',
  robots: { index: false, follow: false },
};

export default function MyPapersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
