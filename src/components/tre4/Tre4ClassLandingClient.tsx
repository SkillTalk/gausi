'use client';

import { useSearchParams } from 'next/navigation';
import { Tre4ClassLanding, type Tre4LandingPaper } from '@/components/tre4/Tre4ClassLanding';

export function Tre4ClassLandingClient({ papers }: { papers: Tre4LandingPaper[] }) {
  const searchParams = useSearchParams();
  return <Tre4ClassLanding papers={papers} selectedSlug={searchParams.get('varg') ?? undefined} />;
}
