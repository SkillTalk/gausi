import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearCachedPaperAccess,
  fetchPaperAccess,
  prefetchPaperAccess,
  readCachedPaperAccess,
  writeCachedPaperAccess,
} from '@/lib/paid/paper-access-cache';

describe('paper access cache', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('returns a fresh cached access result', () => {
    writeCachedPaperAccess('history-paper-1', {
      signedIn: true,
      email: 'student@example.com',
      phone: '9876543210',
      hasAccess: true,
      expiresAt: '2027-01-30T00:00:00.000Z',
    });

    expect(readCachedPaperAccess('history-paper-1')?.hasAccess).toBe(true);
  });

  it('clears one paper or every cached paper', () => {
    writeCachedPaperAccess('a', { signedIn: false, email: null, phone: null, hasAccess: false, expiresAt: null });
    writeCachedPaperAccess('b', { signedIn: true, email: 'a@b.c', phone: '9876543210', hasAccess: true, expiresAt: null });

    clearCachedPaperAccess('a');
    expect(readCachedPaperAccess('a')).toBeNull();
    expect(readCachedPaperAccess('b')?.hasAccess).toBe(true);

    clearCachedPaperAccess();
    expect(readCachedPaperAccess('b')).toBeNull();
  });

  it('stores the access API result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          signedIn: false,
          email: null,
          phone: null,
          hasAccess: false,
          expiresAt: null,
        }),
      }),
    );

    await expect(fetchPaperAccess('history-paper-1')).resolves.toEqual({
      signedIn: false,
      email: null,
      phone: null,
      hasAccess: false,
      expiresAt: null,
    });
    expect(readCachedPaperAccess('history-paper-1')?.signedIn).toBe(false);
  });

  it('does not refetch when a fresh cache entry exists', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    writeCachedPaperAccess('history-paper-1', {
      signedIn: false,
      email: null,
      phone: null,
      hasAccess: false,
      expiresAt: null,
    });

    prefetchPaperAccess('history-paper-1');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
