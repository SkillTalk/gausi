/**
 * useUser — verified student session.
 *
 * The session lives in an HttpOnly cookie set after the email code is checked.
 * localStorage is only a display cache of { userId, email }.
 */
'use client';

import { useCallback, useEffect, useState } from 'react';
import type { UserIdentity } from '@/types/exam';

const IDENTITY_KEY = 'gausi:user:v1';

function writeIdentity(identity: UserIdentity): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
}

function clearIdentity(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(IDENTITY_KEY);
}

export function useUser() {
  const [identity, setIdentityState] = useState<UserIdentity | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session')
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { user?: UserIdentity | null };
        return data.user ?? null;
      })
      .then((user) => {
        if (cancelled) return;
        if (user) writeIdentity(user);
        else clearIdentity();
        setIdentityState(user);
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        clearIdentity();
        setIdentityState(null);
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setIdentity = useCallback((id: UserIdentity) => {
    writeIdentity(id);
    setIdentityState(id);
  }, []);

  const clearUser = useCallback(() => {
    clearIdentity();
    setIdentityState(null);
    void fetch('/api/auth/logout', { method: 'POST' });
  }, []);

  return { identity, loaded, setIdentity, clearUser };
}
