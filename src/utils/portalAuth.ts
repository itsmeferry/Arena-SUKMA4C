import { auth } from '../services/firebaseClient';
import type { PortalSessionState } from '../types/platform';
import { apiFetch } from './apiBase';

const PORTAL_SESSION_STORAGE_KEY = 'arena_sukma_portal_session_v1';

// Keep local HMAC tokens solely in memory so XSS or DevTools inspection of Web Storage cannot exfiltrate raw session secrets.
let inMemoryLocalToken: string | null = null;

interface StoredPortalSessionMeta {
  account: PortalSessionState['account'];
  expiresAt: string;
  authProvider?: 'local' | 'google';
}

export function readStoredPortalSession(): PortalSessionState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PORTAL_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPortalSessionMeta>;
    if (!parsed || !parsed.account || typeof parsed.account.id !== 'string') return null;
    if (
      parsed.authProvider !== 'google' &&
      parsed.expiresAt &&
      Date.now() > Date.parse(parsed.expiresAt)
    ) {
      inMemoryLocalToken = null;
      sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
      return null;
    }
    if (parsed.authProvider === 'google') {
      return {
        token: '__google__',
        expiresAt: parsed.expiresAt || '',
        account: parsed.account,
        authProvider: 'google',
      };
    }
    if (!inMemoryLocalToken) {
      sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
      return null;
    }
    return {
      token: inMemoryLocalToken,
      expiresAt: parsed.expiresAt || '',
      account: parsed.account,
      authProvider: 'local',
    };
  } catch {
    return null;
  }
}

export function writeStoredPortalSession(session: PortalSessionState | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      inMemoryLocalToken = null;
      sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
    } else {
      const provider = session.authProvider || 'local';
      if (provider !== 'google' && session.token && session.token !== '__google__') {
        inMemoryLocalToken = session.token;
      } else if (provider === 'google') {
        inMemoryLocalToken = null;
      }
      const meta: StoredPortalSessionMeta = {
        account: session.account,
        expiresAt: session.expiresAt,
        authProvider: provider,
      };
      sessionStorage.setItem(PORTAL_SESSION_STORAGE_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage errors
  }
}

export async function resolveEffectivePortalToken(fallbackToken: string): Promise<string> {
  const stored = readStoredPortalSession();
  const googleUser = auth.currentUser;
  if (
    googleUser?.emailVerified &&
    (stored?.authProvider === 'google' || fallbackToken === '__google__' || !fallbackToken)
  ) {
    try {
      const freshIdToken = await googleUser.getIdToken();
      if (freshIdToken) return freshIdToken;
    } catch {
      // fall back below
    }
  }
  if (fallbackToken === '__google__') {
    return '';
  }
  return fallbackToken || inMemoryLocalToken || '';
}

export async function portalApiFetch(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const effectiveToken = await resolveEffectivePortalToken(token);
  if (effectiveToken) {
    headers.set('Authorization', `Bearer ${effectiveToken}`);
  }
  if (init.body && !headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await apiFetch(path, {
    ...init,
    headers,
  });

  if (res.status === 401 && auth.currentUser?.emailVerified) {
    const stored = readStoredPortalSession();
    if (stored?.authProvider === 'google' || token === '__google__') {
      try {
        const refreshed = await auth.currentUser.getIdToken(true);
        if (refreshed) {
          const retryHeaders = new Headers(init.headers || {});
          retryHeaders.set('Authorization', `Bearer ${refreshed}`);
          if (init.body && !retryHeaders.has('Content-Type') && !(init.body instanceof FormData)) {
            retryHeaders.set('Content-Type', 'application/json');
          }
          return apiFetch(path, {
            ...init,
            headers: retryHeaders,
          });
        }
      } catch {
        // return original 401 response
      }
    }
  }

  return res;
}

export function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
