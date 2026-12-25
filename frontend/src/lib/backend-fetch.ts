import { getBackendUrl } from "@/lib/backend-url";

/** The free hosting tier can take about a minute to wake up. */
export const BACKEND_TIMEOUT_MS = 55_000;

export type BackendResult<T = unknown> =
  | { ok: true; status: number; data: T; headers: Headers }
  | { ok: false; status: number; message: string; code?: string; details?: unknown; unreachable?: boolean };

/** Pull a readable message out of the several error shapes the API uses. */
export function errorFrom(body: unknown, fallback: string): { message: string; code?: string; details?: unknown } {
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const field = record.error ?? record.msg ?? record.message;
  if (field && typeof field === "object") {
    const f = field as Record<string, unknown>;
    return {
      message: typeof f.message === "string" ? f.message : fallback,
      code: typeof f.code === "string" ? f.code : undefined,
      details: f.details,
    };
  }
  return { message: typeof field === "string" && field ? field : fallback };
}

/** Call the API with a timeout and a plain-language failure. */
export async function backendFetch<T = unknown>(
  path: string,
  init: RequestInit = {},
  fallbackMessage = "The request failed."
): Promise<BackendResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
  try {
    const res = await fetch(`${getBackendUrl()}${path}`, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) {
      return { ok: false, status: res.status, ...errorFrom(body, fallbackMessage) };
    }
    return { ok: true, status: res.status, data: body as T, headers: res.headers };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: 504,
      unreachable: true,
      code: timedOut ? "BACKEND_TIMEOUT" : "BACKEND_UNREACHABLE",
      message: timedOut
        ? "The server is taking too long to answer. It may still be waking up, so try again in a moment."
        : "The server could not be reached. Check your connection and try again.",
    };
  } finally {
    clearTimeout(timer);
  }
}
