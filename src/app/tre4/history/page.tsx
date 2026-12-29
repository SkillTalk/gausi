'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { EmailEntry } from '@/components/EmailEntry';
import { formatTimeHuman } from '@/lib/exam/scoring';
import type { DbAttempt, UserIdentity } from '@/types/exam';
import { PageLoading } from '@/components/PageLoading';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';

export default function HistoryPage() {
  const { identity, loaded, setIdentity, clearUser } = useUser();
  const [attempts, setAttempts] = useState<DbAttempt[]>([]);
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const loadHistory = async (userId: string) => {
    setFetchStatus('loading');
    try {
      const res = await fetch(`/api/attempts?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) throw new Error('fetch failed');
      const data = (await res.json()) as DbAttempt[];
      setAttempts(data);
      setFetchStatus('done');
    } catch {
      setFetchStatus('error');
    }
  };

  useEffect(() => {
    if (loaded && identity) {
      loadHistory(identity.userId);
    } else if (loaded && !identity) {
      setFetchStatus('idle');
    }
    // loadHistory closes over clearUser; identity/loaded are the triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, identity]);

  const handleEmailSuccess = (id: UserIdentity) => {
    setIdentity(id);
  };

  const handleChangeEmail = () => {
    clearUser();
    setAttempts([]);
    setFetchStatus('idle');
  };

  return (
    <CinematicPage
      kicker="My attempts · मेरे अटेम्प्ट"
      title="मेरे अटेम्प्ट"
      subtitle={identity ? `${identity.email} की हिस्ट्री` : 'हिस्ट्री देखने के लिए ईमेल लिखें'}
      backHref="/tre4"
      backLabel="← BPSC TRE 4"
    >
        {identity && (
          <button
            onClick={handleChangeEmail}
            className={styles.ghost}
          >
            ईमेल बदलें
          </button>
        )}

        {/* No identity — show email entry */}
        {loaded && !identity && (
          <EmailEntry onSuccess={handleEmailSuccess} />
        )}

        {/* Loading */}
        {fetchStatus === 'loading' && (
          <PageLoading label="अटेम्प्ट खुल रहे हैं…" />
        )}

        {/* Error */}
        {fetchStatus === 'error' && (
          <div className={styles.panel}>
            <p className={styles.lead}>हिस्ट्री नहीं खुल सकी। फिर कोशिश करें।</p>
            <button
              onClick={() => identity && loadHistory(identity.userId)}
              className={styles.ghost}
            >
              फिर कोशिश करें
            </button>
          </div>
        )}

        {/* Empty */}
        {fetchStatus === 'done' && attempts.length === 0 && (
          <div className={styles.panel}>
            <p className={styles.lead}>
              अभी कोई अटेम्प्ट नहीं है।{' '}
              <Link href="/tre4/daily">टेस्ट शुरू करें</Link>
              {' '}तो हिस्ट्री यहाँ दिखेगी।
            </p>
          </div>
        )}

        {/* Attempt list */}
        {fetchStatus === 'done' && attempts.length > 0 && (
          <div className={styles.list}>
            {attempts.map((a) => (
              <AttemptCard key={a.id} attempt={a} />
            ))}
          </div>
        )}
    </CinematicPage>
  );
}

function AttemptCard({ attempt: a }: { attempt: DbAttempt }) {
  return (
    <div className={styles.card}>
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="flex-1 min-w-0">
          <h2 className={styles.cardLabel}>{a.testTitle}</h2>
          {a.subject && (
            <span className={styles.badge}>
              {a.subject}
            </span>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className={styles.cardFoot}>
            {a.score}/{a.maxScore}
          </div>
          <div className={styles.cardMeta}>{a.accuracy}% सटीकता</div>
        </div>
      </div>

      <p className={styles.cardMeta}>
        अटेम्प्ट #{a.attemptNumber} ·{' '}
        {new Date(a.submittedAt).toLocaleString('hi-IN')} ·{' '}
        {a.language === 'hi' ? 'हिंदी' : 'English'}
      </p>

      <div className="flex flex-wrap gap-2 text-xs font-medium mb-4">
        <Chip colour="green">✅ {a.correct} सही</Chip>
        <Chip colour="red">❌ {a.wrong} गलत</Chip>
        <Chip colour="amber">E {a.optionE} विकल्प E</Chip>
        <Chip colour="slate">— {a.unanswered} नहीं दिए</Chip>
        <Chip colour="indigo">⏱ {formatTimeHuman(a.timeUsedSeconds * 1000)}</Chip>
      </div>

      <Link href={`/tre4/history/${a.id}`} className={styles.ghost}>
        रिजल्ट देखें
      </Link>
    </div>
  );
}

function Chip({ colour, children }: { colour: string; children: React.ReactNode }) {
  const map: Record<string, string> = {
    green: 'bg-green-50 text-green-700',
    red: 'bg-red-50 text-red-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-indigo-50 text-indigo-700',
  };
  return <span className={`px-2 py-1 rounded-full ${map[colour] ?? map.slate}`}>{children}</span>;
}
