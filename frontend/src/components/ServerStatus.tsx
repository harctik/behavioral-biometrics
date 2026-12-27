"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type State = "checking" | "waking" | "ready" | "failed";

/**
 * Pings the API when a page opens. The free hosting tier sleeps when idle and
 * takes up to a minute to start, so the page says so while it waits instead of
 * leaving a button that seems dead. The seconds shown are real elapsed time.
 */
export function useServerReady() {
  const [state, setState] = useState<State>("checking");
  const [seconds, setSeconds] = useState(0);
  const started = useRef(0);

  const check = useCallback(async () => {
    started.current = Date.now();
    setState("checking");
    setSeconds(0);
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - started.current) / 1000);
      setSeconds(elapsed);
      setState((s) => (s === "checking" && elapsed >= 2 ? "waking" : s));
    }, 500);
    try {
      const res = await fetch("/api/wake", { cache: "no-store" });
      setState(res.ok ? "ready" : "failed");
    } catch {
      setState("failed");
    } finally {
      window.clearInterval(timer);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);

  return { state, seconds, retry: check };
}

export function ServerStatus({ state, seconds, retry }: ReturnType<typeof useServerReady>) {
  if (state === "checking" || state === "ready") return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-6 border border-slate-700 rounded-md px-4 py-3 text-sm leading-relaxed"
    >
      {state === "waking" ? (
        <>
          <p className="text-fg font-medium">The server is starting up</p>
          <p className="mt-1 text-muted">
            It sleeps when nobody has used it for a while and can take up to a minute to wake. Waiting for{" "}
            <span className="tabular-nums">{seconds}</span> s.
          </p>
        </>
      ) : (
        <>
          <p className="text-fg font-medium">The server did not answer</p>
          <p className="mt-1 text-muted">Check your connection, then try again.</p>
          <button
            type="button"
            onClick={() => void retry()}
            className="mt-3 h-11 px-4 rounded-md border border-slate-700 text-fg text-sm hover:border-fg transition-colors"
          >
            Try again
          </button>
        </>
      )}
    </div>
  );
}
