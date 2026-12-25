import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

/** Used by the cold-start screen: resolves once the API answers. */
export async function GET() {
  const started = Date.now();
  const result = await backendFetch("/api/v1/health", {}, "The server is not ready.");
  if (!result.ok && result.unreachable) {
    return NextResponse.json({ ready: false, message: result.message }, { status: 503 });
  }
  return NextResponse.json({ ready: true, waited_ms: Date.now() - started });
}
