export type PaperAccessState = {
  signedIn: boolean;
  email: string | null;
  phone: string | null;
  hasAccess: boolean;
  expiresAt: string | null;
};

const CACHE_PREFIX = 'gausi-paper-access:';
const CACHE_TTL_MS = 60 * 1000;
const inflight = new Map<string, Promise<PaperAccessState | null>>();

type CachedAccess = {
  at: number;
  access: PaperAccessState;
};

function isAccessState(value: unknown): value is PaperAccessState {
  if (!value || typeof value !== 'object') return false;
  const access = value as PaperAccessState;
  return (
    typeof access.signedIn === 'boolean' &&
    typeof access.hasAccess === 'boolean' &&
    (access.email === null || typeof access.email === 'string') &&
    (access.phone === null || typeof access.phone === 'string' || access.phone === undefined) &&
    (access.expiresAt === null || typeof access.expiresAt === 'string')
  );
}

export function readCachedPaperAccess(slug: string): PaperAccessState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_PREFIX + slug);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAccess;
    if (!isAccessState(parsed?.access) || Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return parsed.access;
  } catch {
    return null;
  }
}

export function writeCachedPaperAccess(slug: string, access: PaperAccessState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedAccess = { at: Date.now(), access };
    window.sessionStorage.setItem(CACHE_PREFIX + slug, JSON.stringify(payload));
  } catch {
    // Storage can be full or blocked; the page will check access again.
  }
}

export function clearCachedPaperAccess(slug?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (slug) {
      window.sessionStorage.removeItem(CACHE_PREFIX + slug);
      return;
    }
    const keys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) keys.push(key);
    }
    for (const key of keys) window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

export async function fetchPaperAccess(slug: string): Promise<PaperAccessState | null> {
  const pending = inflight.get(slug);
  if (pending) return pending;

  const request = (async () => {
    const response = await fetch(`/api/paid-papers/${slug}`);
    const body = (await response.json()) as PaperAccessState & { error?: string };
    if (!response.ok) return null;
    const access: PaperAccessState = {
      signedIn: Boolean(body.signedIn),
      email: body.email ?? null,
      phone: body.phone ?? null,
      hasAccess: Boolean(body.hasAccess),
      expiresAt: body.expiresAt ?? null,
    };
    writeCachedPaperAccess(slug, access);
    return access;
  })().finally(() => {
    inflight.delete(slug);
  });

  inflight.set(slug, request);
  return request;
}

export function prefetchPaperAccess(slug: string): void {
  if (typeof window === 'undefined') return;
  if (readCachedPaperAccess(slug)) return;
  void fetchPaperAccess(slug).catch(() => {
    // Prefetch is best-effort. The paper page will check again if needed.
  });
}
