'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Route } from 'next';
import { PaidLogin } from '@/components/PaidLogin';
import { useStudentAuth } from '@/components/auth/StudentAuthProvider';
import { CinematicPage } from '@/components/home/CinematicPage';
import { PageLoading } from '@/components/PageLoading';
import styles from '@/components/home/cinematic-home-demo.module.css';

function safeNextPath(value: string | null): Route {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value as Route;
}

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));
  const { user, ready, logout } = useStudentAuth();

  return (
    <CinematicPage
      kicker="Account · खाता"
      title="Sign in"
      subtitle="अपने GAUSI खाते में साइन इन करें"
      lead="ईमेल पर आया कोड डालकर साइन इन करें। खरीद और पेड पेपर इसी खाते में रहते हैं।"
    >
      {!ready ? (
        <p className={styles.lead} role="status">खाता जाँच रहे हैं…</p>
      ) : user ? (
        <div className={styles.panel}>
          <p className={styles.cardMeta}>साइन इन: {user.email}</p>
          <Link href={'/paid/mine' as Route} className={`${styles.primary} inline-flex mt-4`}>
            मेरे पेपर देखें
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className={`${styles.primary} w-full mt-4 py-3`}
          >
            लॉगआउट
          </button>
        </div>
      ) : (
        <PaidLogin
          title="ईमेल से साइन इन करें"
          subtitle="हम आपके ईमेल पर 6 अंकों का कोड भेजेंगे।"
          onSuccess={() => router.replace(nextPath)}
        />
      )}
    </CinematicPage>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoading label="साइन इन खुल रहा है…" />}>
      <LoginInner />
    </Suspense>
  );
}
