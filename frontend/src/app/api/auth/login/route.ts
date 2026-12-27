import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

interface ChallengeBody {
  data: {
    challenge_token: string;
    typing_prompt: string;
    typing?: { samples: number; samples_required: number; active: boolean };
    username?: string;
  };
}

export async function POST(request: Request) {
  let body: { username?: string; password?: string; device_id?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request was not valid." }, { status: 400 });
  }
  const { username, password } = body;
  if (!username || !password) {
    return NextResponse.json({ error: "Enter your username and password." }, { status: 400 });
  }

  const cookieDevice = request.headers.get("cookie")?.match(/device_id=([^;]+)/)?.[1];
  const deviceId = body.device_id || cookieDevice || crypto.randomUUID();
  const payload = username.includes("@")
    ? { username, email: username, password, device_id: deviceId }
    : { username, password, device_id: deviceId };

  const result = await backendFetch<ChallengeBody>(
    "/api/v1/auth/login",
    { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": request.headers.get("user-agent") ?? "" }, body: JSON.stringify(payload) },
    "Sign in failed."
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, code: result.code, details: result.details },
      { status: result.status }
    );
  }

  const { challenge_token, typing_prompt, typing, username: resolved } = result.data.data;
  const response = NextResponse.json({
    success: true,
    phase: "challenge",
    challenge_token,
    typing_prompt,
    typing,
    username: resolved,
  });
  response.cookies.set({
    name: "device_id",
    value: deviceId,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 3600,
  });
  return response;
}
