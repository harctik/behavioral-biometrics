import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decide, isProtectedPath, verifyLocally, verifyWithApi, type TokenState } from "@/lib/session-gate";

const SESSION_COOKIES = ["access_token_cookie", "session_id", "pending_mfa", "username", "csrf_access_token"];

async function tokenState(request: NextRequest): Promise<TokenState | null> {
  const token = request.cookies.get("access_token_cookie")?.value;
  if (!token) return null;
  const local = await verifyLocally(token, process.env.JWT_SECRET_KEY);
  if (local) return local;
  const apiBase = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000";
  return verifyWithApi(token, apiBase.replace(/\/$/, ""));
}

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const needsGate = isProtectedPath(pathname) || pathname === "/otp" || pathname.startsWith("/otp/");
  if (needsGate) {
    const token = await tokenState(request);
    const verdict = decide(pathname, token, request.cookies.has("pending_mfa"));
    if (verdict.action === "redirect") {
      const url = new URL(verdict.to, request.url);
      if (verdict.to === "/login" && isProtectedPath(pathname)) url.searchParams.set("redirect", pathname);
      const response = NextResponse.redirect(url);
      if (verdict.clear) for (const name of SESSION_COOKIES) response.cookies.delete(name);
      return response;
    }
  }

  // Pages under /api other than the sign-in proxies get the token as a Bearer header.
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/auth/") && !pathname.startsWith("/api/demo/")) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete("authorization");
    const accessToken = request.cookies.get("access_token_cookie")?.value;
    if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
