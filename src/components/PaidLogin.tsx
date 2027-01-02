'use client';

import { useId, useState } from 'react';
import { isValidEmail, normalizeEmail } from '@/lib/user-identity';
import { useStudentAuth } from '@/components/auth/StudentAuthProvider';

export function PaidLogin({
  onSuccess,
  title = 'पेपर खरीदने के लिए साइन इन करें',
  subtitle = 'पेड पेपर के लिए ईमेल वेरिफाई करना जरूरी है, ताकि खरीद आपके खाते में रहे।',
}: {
  onSuccess: (email: string) => void;
  title?: string;
  subtitle?: string;
}) {
  const { refresh } = useStudentAuth();
  const emailId = useId();
  const codeId = useId();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const normalized = normalizeEmail(email);

  const requestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(normalized)) {
      setError('सही ईमेल पता लिखें।');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'लॉगिन कोड नहीं भेजा जा सका।');
        return;
      }
      setStep('code');
    } catch {
      setError('नेटवर्क समस्या है। फिर कोशिश करें।');
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      setError('ईमेल में आया 6 अंकों का कोड लिखें।');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized, code: code.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; email?: string };
      if (!res.ok) {
        setError(data.error ?? 'ईमेल या कोड सही नहीं है।');
        return;
      }
      await refresh();
      onSuccess(data.email ?? normalized);
    } catch {
      setError('नेटवर्क समस्या है। फिर कोशिश करें।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-6 max-w-md mx-auto">
      <h2 className="text-xl font-extrabold text-slate-900 mb-1">{title}</h2>
      <p className="text-sm text-slate-600 mb-5">{subtitle}</p>
      {step === 'email' ? (
        <form onSubmit={requestCode}>
          <label htmlFor={emailId} className="block text-sm font-semibold text-slate-700 mb-1.5">ईमेल पता</label>
          <input
            id={emailId}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-slate-300"
            placeholder="you@example.com"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full mt-4 py-3">
            {loading ? 'कोड भेजा जा रहा है…' : 'कोड भेजें'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <label htmlFor={codeId} className="block text-sm font-semibold text-slate-700 mb-1.5">लॉगिन कोड</label>
          <input
            id={codeId}
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full px-4 py-3 rounded-xl border border-slate-300 tracking-[0.4em] text-center"
            placeholder="123456"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full mt-4 py-3">
            {loading ? 'जाँच हो रही है…' : 'वेरिफाई करके आगे बढ़ें'}
          </button>
        </form>
      )}
    </div>
  );
}
