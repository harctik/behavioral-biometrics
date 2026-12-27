import { NextResponse, NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

const COOKIES = [
  "access_token_cookie",
  "session_id",
  "csrf_access_token",
  "pending_mfa",
  "username",
];

export async function POST(request: NextRequest) {
  let sessionId: string | undefined;
  try {
    sessionId = (await request.json())?.session_id;
  } catch {
    // no body; the cookie carries it
  }
  sessionId = sessionId || request.cookies.get("session_id")?.value;
  const token = request.cookies.get("access_token_cookie")?.value;

  // Ending the session on the server is best effort; the cookies are cleared either way.
  if (token) {
    await backendFetch(
      "/api/v1/auth/logout",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ session_id: sessionId }),
      },
      "Sign out failed."
    );
  }

  const response = NextResponse.json({ success: true });
  for (const name of COOKIES) response.cookies.delete(name);
  return response;
}
