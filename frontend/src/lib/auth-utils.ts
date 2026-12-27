/**
 * Cookie and header helpers. The session id lives in an httpOnly cookie, so
 * pages read it from /api/auth/me rather than from document.cookie.
 */

/** Read the CSRF access token from the cookie jar. */
export function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  return document.cookie.match(/csrf_access_token=([^;]+)/)?.[1] || "";
}

/** Build common auth headers for backend API calls. */
export function authHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-CSRF-TOKEN": getCsrfToken(),
  };
}

let cachedCsrf: { token: string; fetchedAt: number } | null = null;
const CSRF_TTL_MS = 30 * 60 * 1000;

/**
 * Headers for a request that changes data. Besides the cookie token, the API
 * wants its own short-lived token in X-App-CSRF, which it hands out from
 * /auth/csrf-token.
 */
export async function writeHeaders(): Promise<Record<string, string>> {
  const now = Date.now();
  if (!cachedCsrf || now - cachedCsrf.fetchedAt > CSRF_TTL_MS) {
    try {
      const res = await fetch("/api/v1/auth/csrf-token", { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      const token = body?.data?.csrf_token ?? body?.csrf_token;
      cachedCsrf = typeof token === "string" && token ? { token, fetchedAt: now } : null;
    } catch {
      cachedCsrf = null;
    }
  }
  return { ...authHeaders(), ...(cachedCsrf ? { "X-App-CSRF": cachedCsrf.token } : {}) };
}
