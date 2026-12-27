import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.text();
  const result = await backendFetch(
    "/api/v1/demo/enrol",
    { method: "POST", headers: { "Content-Type": "application/json" }, body },
    "The demo could not be set up."
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
