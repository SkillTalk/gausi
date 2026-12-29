import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'मेरे अटेम्प्ट — BPSC TRE 4',
  description: 'अपने BPSC TRE 4 टेस्ट अटेम्प्ट और स्कोर देखें।',
  robots: { index: false, follow: false },
};

export default function HistoryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
