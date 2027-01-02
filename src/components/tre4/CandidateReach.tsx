import { siteConfig } from '@/content/site';

const SHARE_TEXT =
  'BPSC TRE 4 Mock Test — GAUSI\n150 questions · 150 marks · 150 minutes\nClass 1–5, 6–8, 9–10, 11–12\nFree practice and full papers in Hindi and English\nhttps://www.gausidigital.com';

const faqs = [
  {
    q: 'Where can I take a BPSC TRE 4 mock test?',
    qHi: 'BPSC TRE 4 मॉक टेस्ट कहाँ दें?',
    a: 'On GAUSI, choose your class and start a mock test. Free practice opens without payment. A full paper has 150 questions, 150 marks, and 150 minutes. GAUSI पर वर्ग चुनकर मॉक टेस्ट दे सकते हो।',
  },
  {
    q: 'Which BPSC TRE 4 class should I choose?',
    qHi: 'कौन सा वर्ग चुनना है?',
    a: 'Choose the class you are applying for: Class 1–5, 6–8, 9–10, or 11–12. Class 1–5 covers Language and General Studies. Other classes also have subject-wise full papers. जिस वर्ग की भर्ती दे रहे हो वही चुनो।',
  },
  {
    q: 'Are the TRE 4 tests in Hindi and English?',
    qHi: 'टेस्ट हिंदी में है?',
    a: 'Yes. Questions are available in Hindi and English, and you can switch language during the test. हाँ, प्रश्न हिंदी और English दोनों में हैं।',
  },
  {
    q: 'What is the difference between a free test and a paid paper?',
    qHi: 'फ्री टेस्ट और पेड पेपर में क्या फर्क है?',
    a: 'Free tests are for daily and topic practice. Paid papers follow the full TRE 4 pattern. After purchase, access to that paper lasts 30 days. फ्री टेस्ट रोजाना प्रैक्टिस के लिए हैं। पेड पेपर पूरा TRE 4 पैटर्न है।',
  },
];

export function candidateReachJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: `${item.q} / ${item.qHi}`,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function CandidateReach() {
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`;
  const telegram = `https://t.me/share/url?url=${encodeURIComponent(siteConfig.url)}&text=${encodeURIComponent(SHARE_TEXT)}`;

  return (
    <section className="cinematic-reach mt-8 rounded-3xl border border-slate-200 bg-white/80">
      <div className="container max-w-3xl space-y-6 py-8">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">BPSC TRE 4 Mock Test</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            Bihar teacher candidates can practise BPSC TRE 4 here by class.
            {siteConfig.name} keeps free tests open, and full papers are 150 questions and 150 minutes.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            बिहार शिक्षक भर्ती TRE 4 के कैंडिडेट यहाँ वर्ग के हिसाब से प्रैक्टिस कर सकते हैं।
            फ्री टेस्ट खुला है, और पूरे पेपर 150 प्रश्न · 150 मिनट के हैं।
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#128C7E] px-5 text-sm font-semibold text-white"
          >
            Share on WhatsApp
          </a>
          <a
            href={telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-slate-900 px-5 text-sm font-semibold text-white"
          >
            Share on Telegram
          </a>
        </div>

        <div className="space-y-4">
          {faqs.map((item) => (
            <div key={item.q}>
              <h3 className="text-sm font-semibold text-slate-900">{item.q}</h3>
              <p className="mt-1 text-sm font-medium text-slate-800">{item.qHi}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
