import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

interface VerifyBody {
  data: {
    access_token: string;
    session_id: string;
    mfa_required?: boolean;
    decision?: string;
    verification?: unknown;
    device_new?: boolean;
    username?: string;
  };
}

const secure = process.env.NODE_ENV === "production";
const TOKEN_SECONDS = 15 * 60;

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request was not valid." }, { status: 400 });
  }
  const { challenge_token, typed_text, behavioral_data, keystroke_profile } = body;
  const deviceId = request.headers.get("cookie")?.match(/device_id=([^;]+)/)?.[1] || "";

  const result = await backendFetch<VerifyBody>(
    "/api/v1/auth/login/verify",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Device-Id": deviceId, "User-Agent": request.headers.get("user-agent") ?? "" },
      body: JSON.stringify({ challenge_token, typed_text, behavioral_data, keystroke_profile }),
    },
    "Verification failed."
  );

  if (!result.ok) {
    // Keep the real status so the page can tell "blocked" from "expired" from "typo".
    return NextResponse.json(
      { error: result.message, code: result.code, verification: result.details },
      { status: result.status }
    );
  }

  const { access_token, session_id, mfa_required, decision, verification, device_new, username } =
    result.data.data;

  const response = NextResponse.json({
    success: true,
    mfa_required: Boolean(mfa_required),
    decision,
    verification,
    device_new,
  });

  response.cookies.set({
    name: "access_token_cookie",
    value: access_token,
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: TOKEN_SECONDS,
  });
  response.cookies.set({
    name: "session_id",
    value: session_id,
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 3600,
  });
  response.cookies.set({
    name: "username",
    value: username || "",
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 3600,
  });
  if (mfa_required) {
    response.cookies.set({
      name: "pending_mfa",
      value: "true",
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 5 * 60,
    });
  }

  const csrf = result.headers.get("set-cookie")?.match(/csrf_access_token=([^;]+)/)?.[1];
  if (csrf) {
    response.cookies.set({
      name: "csrf_access_token",
      value: csrf,
      httpOnly: false,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: TOKEN_SECONDS,
    });
  }
  return response;
}
