import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.text();
  const result = await backendFetch(
    "/api/v1/demo/check",
    { method: "POST", headers: { "Content-Type": "application/json" }, body },
    "The attempt could not be checked."
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
