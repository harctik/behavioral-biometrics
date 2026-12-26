import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

/**
 * The signed-in user, read through the httpOnly cookie. The server decides:
 * a cookie without a token the API accepts is not a session.
 */
export async function GET(request: Request) {
  const optional = new URL(request.url).searchParams.get("optional") === "1";
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token_cookie")?.value;
  if (!token) {
    // Public pages ask with ?optional=1 so a visitor who is not signed in is
    // an answer, not a failed request.
    if (optional) return NextResponse.json({ authenticated: false });
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const result = await backendFetch<Record<string, unknown>>(
    "/api/v1/auth/me",
    { headers: { Authorization: `Bearer ${token}` } },
    "Not signed in."
  );
  if (!result.ok) {
    if (optional && !result.unreachable) return NextResponse.json({ authenticated: false });
    const status = result.unreachable ? 503 : 401;
    return NextResponse.json({ error: result.message, code: result.code }, { status });
  }
  const user = (result.data.data ?? result.data) as Record<string, unknown>;
  return NextResponse.json({ ...user, authenticated: user.aal !== "pending" });
}
