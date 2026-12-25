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
