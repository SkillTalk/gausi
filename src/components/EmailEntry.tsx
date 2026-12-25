'use client';

import { useState, useId } from 'react';
import { isValidEmail, normalizeEmail } from '@/lib/user-identity';
import type { UserIdentity } from '@/types/exam';

interface EmailEntryProps {
  onSuccess: (identity: UserIdentity) => void;
}

type Status = 'idle' | 'loading' | 'error';
type Step = 'email' | 'code';

export function EmailEntry({ onSuccess }: EmailEntryProps) {
  const emailId = useId();
  const codeId = useId();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>('email');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const normalized = normalizeEmail(email);
  const valid = isValidEmail(normalized);

  const requestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    setErrorMsg('');

    try {
      const res = await fetch('/api/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(data.error ?? 'Something went wrong. Please try again.');
        setStatus('error');
        return;
      }

      setStep('code');
      setStatus('idle');
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.');
      setStatus('error');
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      setErrorMsg('Enter the 6-digit code from your email.');
      return;
    }

    setStatus('loading');
    setErrorMsg('');

    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized, code: code.trim() }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(data.error ?? 'Invalid email or code.');
        setStatus('error');
        return;
      }

      const user = (await res.json()) as { userId: string; email: string };
      onSuccess({ userId: user.userId, email: user.email });
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.');
      setStatus('error');
    }
  };

  return (
    <div className="card p-6 max-w-md mx-auto">
      <div className="h-1 -mx-6 -mt-6 mb-6 rounded-t-2xl bg-gradient-to-r from-brand-500 to-purple-500" />

      <h2 className="text-xl font-extrabold text-slate-900 mb-1">Save Your Test History</h2>
      <p className="text-sm text-slate-600 mb-5 leading-relaxed">
        {step === 'email'
          ? 'Enter your email. We will send a 6-digit code to confirm it is yours.'
          : `Enter the code sent to ${normalized}.`}
      </p>

      {step === 'email' ? (
        <form onSubmit={requestCode} noValidate>
          <label htmlFor={emailId} className="block text-sm font-semibold text-slate-700 mb-1.5">
            Email address
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            disabled={status === 'loading'}
            className={`
              w-full px-4 py-3 rounded-xl border text-base bg-white
              focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400
              disabled:opacity-60 transition
              ${errorMsg ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-300'}
            `}
          />

          {errorMsg && (
            <p className="mt-2 text-sm text-red-600">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={status === 'loading' || !email.trim()}
            className="btn-primary w-full mt-4 py-3 text-base disabled:opacity-50"
          >
            {status === 'loading' ? 'Sending code…' : 'Send code →'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} noValidate>
          <label htmlFor={codeId} className="block text-sm font-semibold text-slate-700 mb-1.5">
            Login code
          </label>
          <input
            id={codeId}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            maxLength={6}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
              if (errorMsg) setErrorMsg('');
            }}
            disabled={status === 'loading'}
            className={`
              w-full px-4 py-3 rounded-xl border text-base bg-white tracking-[0.4em] text-center
              focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400
              disabled:opacity-60 transition
              ${errorMsg ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-300'}
            `}
          />

          {errorMsg && (
            <p className="mt-2 text-sm text-red-600">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={status === 'loading' || code.trim().length !== 6}
            className="btn-primary w-full mt-4 py-3 text-base disabled:opacity-50"
          >
            {status === 'loading' ? 'Checking code…' : 'Verify and continue →'}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep('email');
              setCode('');
              setErrorMsg('');
              setStatus('idle');
            }}
            className="w-full mt-3 text-sm text-slate-500 underline"
          >
            Use a different email
          </button>
        </form>
      )}

      <p className="mt-4 text-xs text-slate-400 text-center leading-relaxed">
        Your email is used only to save your test history.
      </p>
    </div>
  );
}
