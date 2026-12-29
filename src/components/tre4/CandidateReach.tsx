import { siteConfig } from '@/content/site';

const SHARE_TEXT =
  'BPSC TRE 4 मॉक टेस्ट — GAUSI\n150 प्रश्न · 150 अंक · 150 मिनट\nवर्ग 1–5, 6–8, 9–10, 11–12\nफ्री प्रैक्टिस और पूरे पेपर, हिंदी और English\nhttps://www.gausidigital.com';

const faqs = [
  {
    q: 'BPSC TRE 4 मॉक टेस्ट कहाँ दें?',
    a: 'GAUSI पर वर्ग चुनकर मॉक टेस्ट दे सकते हो। फ्री प्रैक्टिस बिना पेमेंट के खुलती है। पूरा पेपर 150 प्रश्न, 150 अंक और 150 मिनट का है।',
  },
  {
    q: 'कौन सा वर्ग चुनना है?',
    a: 'जिस वर्ग की भर्ती दे रहे हो वही चुनो: वर्ग 1–5, 6–8, 9–10 या 11–12। वर्ग 1–5 में भाषा और सामान्य अध्ययन है। बाकी वर्गों में विषयवार पूरे पेपर हैं।',
  },
  {
    q: 'टेस्ट हिंदी में है?',
    a: 'हाँ। प्रश्न हिंदी और English दोनों में हैं। टेस्ट के दौरान भाषा बदल सकते हो।',
  },
  {
    q: 'फ्री टेस्ट और पेड पेपर में क्या फर्क है?',
    a: 'फ्री टेस्ट रोजाना और टॉपिक प्रैक्टिस के लिए हैं। पेड पेपर पूरा TRE 4 पैटर्न है। खरीद के बाद उस पेपर का एक्सेस 30 दिन रहता है।',
  },
];

export function candidateReachJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function CandidateReach() {
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`;
  const telegram = `https://t.me/share/url?url=${encodeURIComponent('https://www.gausidigital.com')}&text=${encodeURIComponent(SHARE_TEXT)}`;

  return (
    <section className="border-t border-slate-200 bg-white">
      <div className="container max-w-3xl space-y-6 py-8">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">BPSC TRE 4 मॉक टेस्ट</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            बिहार शिक्षक भर्ती TRE 4 के कैंडिडेट यहाँ वर्ग के हिसाब से प्रैक्टिस कर सकते हैं।
            {siteConfig.name} पर फ्री टेस्ट खुला है, और पूरे पेपर 150 प्रश्न · 150 मिनट के हैं।
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#128C7E] px-5 text-sm font-semibold text-white"
          >
            WhatsApp पर भेजें
          </a>
          <a
            href={telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-slate-900 px-5 text-sm font-semibold text-white"
          >
            Telegram पर भेजें
          </a>
        </div>

        <div className="space-y-4">
          {faqs.map((item) => (
            <div key={item.q}>
              <h3 className="text-sm font-semibold text-slate-900">{item.q}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
