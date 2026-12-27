"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RhythmTape } from "@/components/typing/RhythmTape";
import { cn } from "@/lib/utils";

interface Row {
  name: string;
  mean: number;
  seen: number;
}

interface Profile {
  samples: number;
  samples_required: number;
  active: boolean;
  allow_at: number;
  block_below: number;
  holds: Row[];
  gaps: Row[];
}

interface Check {
  action: string;
  created_at: string;
  decision: "allow" | "step_up" | "block" | null;
  score: number | null;
  reason: string | null;
}

const REASONS: Record<string, string> = {
  learning: "Still learning your rhythm, so it could not decline you",
  rhythm_matches: "The rhythm matched",
  rhythm_differs: "The rhythm was far from yours",
  rhythm_unclear: "Close, but not close enough to be sure",
  not_enough_typing: "Too little typing to judge",
};

const OUTCOME: Record<string, string> = {
  allow: "Signed in",
  step_up: "Asked for a code",
  block: "Declined",
};

function when(value: string): string {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function RhythmPage() {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checks, setChecks] = useState<Check[]>([]);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await fetch("/api/v1/auth/typing", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      setProfile(body.data.profile);
      setChecks(body.data.checks);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-4xl px-5 sm:px-8 py-10 keyed">
      <h1 className="page-title text-3xl font-semibold tracking-tight">Your rhythm</h1>
      <p className="mt-2 text-muted max-w-xl leading-relaxed">
        What the server has learned about how you type, and what it decided on your recent sign-ins. Only timings are
        stored. The text you typed is not.
      </p>

      {state === "loading" && (
        <div role="status" aria-live="polite" className="mt-10 space-y-6" aria-label="Loading your rhythm">
          <div className="h-5 w-56 rounded bg-surface-2 animate-pulse" />
          <div className="h-28 rounded bg-surface-2 animate-pulse" />
          <div className="h-28 rounded bg-surface-2 animate-pulse" />
        </div>
      )}

      {state === "error" && (
        <div role="alert" className="mt-10 border border-slate-700 rounded-md p-5">
          <p className="font-medium">Your rhythm could not be loaded</p>
          <p className="mt-1 text-sm text-muted">The server may be waking up. Give it a moment and try again.</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 h-11 px-4 rounded-md border border-slate-700 text-sm hover:border-fg transition-colors"
          >
            Try again
          </button>
        </div>
      )}

      {state === "ready" && profile && (
        <div className="mt-10 space-y-12">
          <section aria-labelledby="status">
            <h2 id="status" className="text-sm font-medium text-muted">
              Status
            </h2>
            <p className="mt-2 text-xl font-medium">
              {profile.active
                ? "Active. Sign-ins are checked against your rhythm."
                : `Learning: ${profile.samples} of ${profile.samples_required} samples.`}
            </p>
            {!profile.active && (
              <p className="mt-1 text-sm text-muted">
                Each sign-in adds one sample. Until there are {profile.samples_required}, the check cannot decline you.
              </p>
            )}
          </section>

          <section aria-labelledby="enrolled">
            <h2 id="enrolled" className="text-sm font-medium text-muted">
              Enrolled rhythm
            </h2>
            {profile.holds.length === 0 ? (
              <p className="mt-3 text-muted">Nothing enrolled yet. Sign in once to start.</p>
            ) : (
              <div className="mt-4 space-y-8">
                <RhythmTape
                  keys={profile.holds.map((r) => ({ key: r.name, hold: r.mean, gap: null }))}
                  label="Time each key is held"
                  only="hold"
                  describe="milliseconds, keys you use most"
                  reference
                />
                <RhythmTape
                  keys={profile.gaps.map((r) => ({ key: r.name, hold: null, gap: r.mean }))}
                  label="Pause between pairs of keys"
                  only="gap"
                  describe="milliseconds, pairs you use most"
                  reference
                />
              </div>
            )}
          </section>

          <section aria-labelledby="checks">
            <h2 id="checks" className="text-sm font-medium text-muted">
              Recent checks
            </h2>
            {checks.length === 0 ? (
              <p className="mt-3 text-muted">No sign-ins recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {checks.map((c, i) => (
                  <li key={i} className="py-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className="w-36 text-sm text-muted tabular-nums">{when(c.created_at)}</span>
                    <span
                      className={cn(
                        "font-medium",
                        c.decision === "block" && "text-accent-danger"
                      )}
                    >
                      {c.decision ? OUTCOME[c.decision] : c.action.replace(/_/g, " ")}
                    </span>
                    <span className="text-sm text-muted">{c.reason ? (REASONS[c.reason] ?? c.reason) : ""}</span>
                    {c.score !== null && (
                      <span className="ml-auto text-sm tabular-nums text-muted">match {c.score.toFixed(2)}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-sm text-muted">
            Want to see how it works without an account?{" "}
            <Link href="/demo" className="type-link text-fg">
              Try the live demo
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}
