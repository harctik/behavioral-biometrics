import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

/** Ask the API to send the one-time code for the signed-in step-up session. */
export async function POST(request: Request) {
  let body: { session_id?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token_cookie")?.value;
  const sessionId = body.session_id || cookieStore.get("session_id")?.value;
  if (!accessToken) {
    return NextResponse.json({ error: "Your session ended. Sign in again." }, { status: 401 });
  }

  const result = await backendFetch<Record<string, unknown>>(
    "/api/v1/auth/send-otp-email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        // The API reads the caller's address to decide whether a code may be shown on screen.
        ...(request.headers.get("x-forwarded-for") ? { "X-Forwarded-For": request.headers.get("x-forwarded-for") as string } : {}),
      },
      body: JSON.stringify({ session_id: sessionId }),
    },
    "The code could not be sent."
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
