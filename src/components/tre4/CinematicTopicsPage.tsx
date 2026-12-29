'use client';

import Link from 'next/link';
import type { Route } from 'next';
import type { TopicGroup } from '@/types/exam';
import type { DbTopicTest } from '@/lib/topics-merge';
import { CinematicStage } from '@/components/home/CinematicStage';
import { resetTiltCard, tiltCard } from '@/components/home/cinematic-tilt';
import styles from '@/components/home/cinematic-home-demo.module.css';

type GroupView = TopicGroup & {
  dynamicTests: DbTopicTest[];
};

type Props = {
  groups: GroupView[];
  topicTestMap: Record<string, string>;
  filteredLabel?: string | null;
  filteredLabelHi?: string | null;
};

export function CinematicTopicsPage({
  groups,
  topicTestMap,
  filteredLabel,
  filteredLabelHi,
}: Props) {
  return (
    <CinematicStage>
      <section className={styles.hero}>
        <div>
          <Link href={(filteredLabel ? '/tre4/topics' : '/tre4') as Route} className={styles.cardMeta}>
            {filteredLabel ? '← All Subjects' : '← BPSC TRE 4'}
          </Link>
          <p className={styles.kicker}>Topic practice · टॉपिक प्रैक्टिस</p>
          <h1 className={styles.title}>
            {filteredLabel ? `BPSC TRE 4 ${filteredLabel} Practice` : 'BPSC TRE 4 Topic-wise Practice'}
            <span>
              {filteredLabel
                ? `${filteredLabelHi} टॉपिक चुनकर प्रैक्टिस शुरू करें।`
                : 'विषय और टॉपिक चुनकर फ्री प्रैक्टिस शुरू करें।'}
            </span>
          </h1>
          <p className={styles.lead}>
            {filteredLabel
              ? `Choose a ${filteredLabel} topic to start practising.`
              : 'Choose a subject and topic to start practising.'}
          </p>
        </div>
      </section>

      {groups.map((group) => (
        <section key={group.id}>
          <h2 className={styles.groupTitle}>
            {group.label} · {group.labelHi}
          </h2>
          <div className={styles.space}>
            <div className={styles.subjectGrid}>
              {group.topics.map((topic) => {
                const testSlug = topicTestMap[topic.id];
                const isAvailable = topic.available && Boolean(testSlug);
                const card = (
                  <>
                    <h3 className={styles.cardLabel}>{topic.label}</h3>
                    <p className={styles.cardMeta}>{topic.labelHi}</p>
                    <p className={styles.cardFoot}>
                      {isAvailable ? 'Start Practice · प्रैक्टिस शुरू करें' : 'Coming soon · जल्द आएगा'}
                    </p>
                  </>
                );

                if (isAvailable && testSlug) {
                  return (
                    <Link
                      key={topic.id}
                      href={`/tre4/${testSlug}/instructions` as Route}
                      className={styles.card}
                      onPointerMove={tiltCard}
                      onPointerLeave={resetTiltCard}
                    >
                      {card}
                    </Link>
                  );
                }

                return (
                  <div key={topic.id} className={`${styles.card} ${styles.muted}`}>
                    {card}
                  </div>
                );
              })}

              {group.dynamicTests.map((dbTest) => (
                <Link
                  key={dbTest.slug}
                  href={`/tre4/${dbTest.slug}/instructions` as Route}
                  className={styles.card}
                  onPointerMove={tiltCard}
                  onPointerLeave={resetTiltCard}
                >
                  <h3 className={styles.cardLabel}>{dbTest.title}</h3>
                  <p className={styles.cardMeta}>{dbTest.titleHi}</p>
                  <p className={styles.cardFoot}>Start Practice · प्रैक्टिस शुरू करें</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ))}
    </CinematicStage>
  );
}
