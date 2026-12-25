import { jwtVerify } from "jose";

/** Pages that need a fully signed-in session. */
export const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/challenge"];

export type TokenState =
  | { state: "valid"; aal: string }
  | { state: "pending" }
  | { state: "invalid" };

export type GateAction =
  | { action: "allow" }
  | { action: "redirect"; to: string; clear: boolean };

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Check a token's signature locally. Returns null when no secret is set here. */
export async function verifyLocally(token: string, secret: string | undefined): Promise<TokenState | null> {
  if (!secret) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    const aal = typeof payload.aal === "string" ? payload.aal : "pwd";
    return aal === "pending" ? { state: "pending" } : { state: "valid", aal };
  } catch {
    return { state: "invalid" };
  }
}

const remembered = new Map<string, { until: number; result: TokenState }>();
const REMEMBER_MS = 30_000;

/**
 * Ask the API whether it accepts this token. Used only when the signing key
 * is not configured on the web host. Answers are kept for a few seconds so a
 * page load does not cost one round trip per request.
 */
export async function verifyWithApi(token: string, apiBase: string, now = Date.now()): Promise<TokenState> {
  const hit = remembered.get(token);
  if (hit && hit.until > now) return hit.result;
  let result: TokenState = { state: "invalid" };
  try {
    const res = await fetch(`${apiBase}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const body = await res.json();
      const user = body.data ?? body;
      result = user.aal === "pending" ? { state: "pending" } : { state: "valid", aal: user.aal ?? "pwd" };
    }
  } catch {
    // An unreachable API means we cannot vouch for the token.
    return { state: "invalid" };
  }
  if (remembered.size > 500) remembered.clear();
  remembered.set(token, { until: now + REMEMBER_MS, result });
  return result;
}

export function decide(
  pathname: string,
  token: TokenState | null,
  hasPendingCookie: boolean
): GateAction {
  if (pathname === "/otp" || pathname.startsWith("/otp/")) {
    if (token?.state === "pending" && hasPendingCookie) return { action: "allow" };
    return { action: "redirect", to: "/login", clear: token?.state === "invalid" };
  }
  if (!isProtectedPath(pathname)) return { action: "allow" };
  if (token?.state === "valid") return { action: "allow" };
  if (token?.state === "pending") return { action: "redirect", to: "/otp", clear: false };
  return { action: "redirect", to: "/login", clear: token?.state === "invalid" };
}
