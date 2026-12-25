import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

/** Re-check a password for a sensitive action inside the current session. */
export async function POST(request: Request) {
  let body: { password?: string; behavioral_data?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request was not valid." }, { status: 400 });
  }
  const cookieStore = await cookies();
  const sessionId = cookieStore.get("session_id")?.value;
  const token = cookieStore.get("access_token_cookie")?.value;
  if (!sessionId || !token) {
    return NextResponse.json({ error: "Your session ended. Sign in again." }, { status: 401 });
  }

  const result = await backendFetch(
    "/api/v1/auth/password-verify",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password: body.password, behavioral_data: body.behavioral_data }),
    },
    "Verification failed."
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: result.status });
  }
  return NextResponse.json({ success: true, session_id: sessionId });
}
