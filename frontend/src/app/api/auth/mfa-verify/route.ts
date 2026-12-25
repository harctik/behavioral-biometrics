import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

/** Exchange a one-time code for a full session token. */
export async function POST(request: Request) {
  let body: { session_id?: string; otp?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request was not valid." }, { status: 400 });
  }
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token_cookie")?.value;
  const sessionId = body.session_id || cookieStore.get("session_id")?.value;
  if (!accessToken) {
    return NextResponse.json({ error: "Your session ended. Sign in again." }, { status: 401 });
  }

  const result = await backendFetch<{ data?: { access_token?: string } }>(
    "/api/v1/auth/mfa/verify",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ session_id: sessionId, otp: body.otp }),
    },
    "That code was not accepted."
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: result.status });
  }

  const secure = process.env.NODE_ENV === "production";
  const response = NextResponse.json({ success: true });
  response.cookies.delete("pending_mfa");
  const token = result.data.data?.access_token;
  if (token) {
    response.cookies.set({
      name: "access_token_cookie",
      value: token,
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 15 * 60,
    });
    const csrf = result.headers.get("set-cookie")?.match(/csrf_access_token=([^;]+)/)?.[1];
    if (csrf) {
      response.cookies.set({
        name: "csrf_access_token",
        value: csrf,
        httpOnly: false,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: 15 * 60,
      });
    }
  }
  return response;
}
