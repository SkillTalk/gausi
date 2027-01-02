'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearCachedPaperAccess } from '@/lib/paid/paper-access-cache';

export type StudentUser = {
  userId: string;
  email: string;
};

type StudentAuthValue = {
  user: StudentUser | null;
  ready: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const StudentAuthContext = createContext<StudentAuthValue | null>(null);

async function readSession(): Promise<StudentUser | null> {
  const res = await fetch('/api/auth/session', { cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as { user?: StudentUser | null };
  if (!data.user?.email || !data.user.userId) return null;
  return data.user;
}

export function StudentAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUser(await readSession());
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    clearCachedPaperAccess();
    setUser(null);
    window.location.reload();
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ user, ready, refresh, logout }),
    [user, ready, refresh, logout],
  );

  return <StudentAuthContext.Provider value={value}>{children}</StudentAuthContext.Provider>;
}

export function useStudentAuth(): StudentAuthValue {
  const value = useContext(StudentAuthContext);
  if (!value) {
    throw new Error('useStudentAuth must be used within StudentAuthProvider');
  }
  return value;
}
