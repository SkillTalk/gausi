'use client';

import { useId, useState } from 'react';
import { isValidEmail, normalizeEmail } from '@/lib/user-identity';

export function PaidLogin({ onSuccess }: { onSuccess: (email: string) => void }) {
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
      setError('Please enter a valid email address.');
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
        setError(data.error ?? 'Could not send the login code.');
        return;
      }
      setStep('code');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit code from your email.');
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
        setError(data.error ?? 'Invalid email or code.');
        return;
      }
      onSuccess(data.email ?? normalized);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-6 max-w-md mx-auto">
      <h2 className="text-xl font-extrabold text-slate-900 mb-1">Sign in to buy this test</h2>
      <p className="text-sm text-slate-600 mb-5">
        Paid tests need a verified email so the purchase stays with you.
      </p>
      {step === 'email' ? (
        <form onSubmit={requestCode}>
          <label htmlFor={emailId} className="block text-sm font-semibold text-slate-700 mb-1.5">Email address</label>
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
            {loading ? 'Sending code…' : 'Send code →'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <label htmlFor={codeId} className="block text-sm font-semibold text-slate-700 mb-1.5">Login code</label>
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
            {loading ? 'Checking…' : 'Verify and continue →'}
          </button>
        </form>
      )}
    </div>
  );
}
