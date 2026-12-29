'use client';

import { useEffect, useState } from 'react';
import { getRevisionList, removeFromRevision } from '@/lib/exam/revision';
import type { RevisionQuestion, Lang, OptionKey } from '@/types/exam';
import { CinematicPage } from '@/components/home/CinematicPage';
import styles from '@/components/home/cinematic-home-demo.module.css';

export default function RevisionPage() {
  const [items, setItems] = useState<RevisionQuestion[]>([]);
  const [lang, setLang] = useState<Lang>('hi');

  useEffect(() => {
    setItems(getRevisionList());
  }, []);

  const handleRemove = (id: string, testId: string) => {
    removeFromRevision(id, testId);
    setItems(getRevisionList());
  };

  const reasonLabel: Record<RevisionQuestion['reason'], string> = {
    wrong: 'Wrong Answer',
    optionE: 'Skipped (E)',
    manual: 'Manually saved',
  };

  return (
    <CinematicPage
      kicker="Revision · रिवीजन"
      title="Revision List"
      subtitle="Saved questions from your test results."
      backHref="/tre4"
      backLabel="← BPSC TRE 4"
    >
        <div className="flex gap-2 mb-4">
          {(['hi', 'en'] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={lang === l ? styles.primary : styles.ghost}
            >
              {l === 'hi' ? 'हिंदी' : 'English'}
            </button>
          ))}
        </div>

        {items.length === 0 && (
          <div className={styles.panel}>
            <p className={styles.lead}>
              No saved questions yet. After finishing a test, use{' '}
              <strong>Save for Revision</strong> on wrong answers.
            </p>
          </div>
        )}

        <div className={styles.list}>
          {items.map((item) => {
            const t = item[lang];
            if (!t) {
              return (
                <div key={`${item.id}-${item.testId}`} className={styles.card}>
                  This saved question needs to be added again from a signed-in result.
                  <button
                    onClick={() => handleRemove(item.id, item.testId)}
                    className="ml-2 underline"
                  >
                    Remove
                  </button>
                </div>
              );
            }

            return (
              <div key={`${item.id}-${item.testId}`} className={`${styles.card} space-y-3`}>
                {/* Header */}
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    item.reason === 'wrong'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {reasonLabel[item.reason]}
                  </span>
                  <button
                    onClick={() => handleRemove(item.id, item.testId)}
                    className="text-xs text-slate-400 hover:text-red-600"
                  >
                    Remove
                  </button>
                </div>

                {/* Question */}
                <p className={styles.cardLabel} style={{ fontSize: 16, lineHeight: 1.7 }}>
                  {t.question}
                </p>

                {/* Answers */}
                <div className="flex flex-col gap-1.5 text-sm">
                  {item.selectedOption && item.selectedOption !== item.correctOption && (
                    <div className="bg-red-50 text-red-800 rounded-lg px-3 py-2">
                      <span className="font-bold">Your answer:</span>{' '}
                      {item.selectedOption}. {t.options[item.selectedOption as OptionKey]}
                    </div>
                  )}
                  <div className="bg-green-50 text-green-800 rounded-lg px-3 py-2">
                    <span className="font-bold">Correct:</span>{' '}
                    {item.correctOption}. {t.options[item.correctOption]}
                  </div>
                </div>

                {/* Explanation */}
                <p className={styles.cardMeta}>
                  {t.explanation}
                </p>
              </div>
            );
          })}
        </div>
    </CinematicPage>
  );
}
