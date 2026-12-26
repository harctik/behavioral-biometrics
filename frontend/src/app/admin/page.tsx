"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/Mark";
import { AuthInlineMessage } from "@/components/auth/AuthPrimitives";
import { authHeaders, writeHeaders } from "@/lib/auth-utils";
import { usePageExit } from "@/lib/use-page-exit";
import { cn } from "@/lib/utils";

interface Metrics {
  active_sessions: number;
  accounts: number;
  signed_in_24h: number;
  asked_for_code_24h: number;
  declined_24h: number;
}

interface SessionRow {
  user_id: number;
  username: string;
  role: string;
  ip: string | null;
  device: string;
  level: string;
  last_activity: string | null;
}

interface ChainResult {
  is_valid: boolean;
  verified_count: number;
}

const ROLES = ["user", "analyst", "admin"] as const;

const LEVEL: Record<string, string> = {
  pwd: "Password",
  mfa: "Password and code",
  pending: "Waiting for a code",
  blocked: "Declined",
};

function seen(value: string | null): string {
  if (!value) return "";
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function Figure({ label, value, note }: { label: string; value: number | null; note: string }) {
  return (
    <div className="py-4 border-b border-border sm:border-b-0 sm:border-r last:border-r-0 sm:px-5 first:sm:pl-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tabular-nums">{value ?? "-"}</dd>
      <dd className="mt-1 text-sm text-muted">{note}</dd>
    </div>
  );
}

export default function AdminPage() {
  const { go, leaving } = usePageExit();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [chain, setChain] = useState<ChainResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [saving, setSaving] = useState<number | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const [stats, live, me] = await Promise.all([
        fetch("/api/v1/admin/dashboard-stats", { cache: "no-store" }),
        fetch("/api/v1/admin/live-sessions", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (!stats.ok || !live.ok) throw new Error();
      setMetrics((await stats.json()).metrics);
      setSessions((await live.json()).sessions);
      setSessionId(me.ok ? ((await me.json()).session_id ?? "") : "");
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function verifyChain() {
    setChecking(true);
    setNotice(null);
    setChain(null);
    try {
      const res = await fetch(`/api/v1/admin/audit-evidence/verify?session_id=${encodeURIComponent(sessionId)}`, {
        headers: authHeaders(),
        cache: "no-store",
      });
      if (res.status === 403) {
        setNotice({
          tone: "error",
          text: "Checking the audit log needs a session that also passed the one-time code.",
        });
        return;
      }
      if (!res.ok) throw new Error();
      setChain(await res.json());
    } catch {
      setNotice({ tone: "error", text: "The audit log could not be checked. Try again." });
    } finally {
      setChecking(false);
    }
  }

  async function setRole(row: SessionRow, role: string) {
    setSaving(row.user_id);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/admin/users/role", {
        method: "POST",
        headers: await writeHeaders(),
        body: JSON.stringify({ user_id: row.user_id, role, session_id: sessionId }),
      });
      if (res.status === 403) {
        setNotice({ tone: "error", text: "Changing a role needs a session that also passed the one-time code." });
        return;
      }
      if (!res.ok) throw new Error();
      setSessions((rows) => rows.map((r) => (r.user_id === row.user_id ? { ...r, role } : r)));
      setNotice({ tone: "success", text: `${row.username} is now ${role}.` });
    } catch {
      setNotice({ tone: "error", text: "The role could not be changed. Try again." });
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 py-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          <Link href="/" aria-label="AetherAuth home">
            <Wordmark />
          </Link>
          <button
            type="button"
            onClick={() => go("/dashboard")}
            className="h-11 px-3 -ml-3 sm:ml-0 rounded-md text-sm text-muted hover:text-fg transition-colors"
          >
            Back to your rhythm
          </button>
        </div>
      </header>

      <main className={cn("flex-1 mx-auto w-full max-w-5xl px-5 sm:px-8 py-10 keyed", leaving && "page-out")}>
        <h1 className="page-title text-3xl font-semibold tracking-tight">Administration</h1>
        <p className="mt-2 text-muted max-w-xl leading-relaxed">
          Counts read from the database when this page loaded. Nothing here is estimated.
        </p>

        {state === "loading" && (
          <div role="status" aria-label="Loading" className="mt-10 space-y-4">
            <div className="h-24 rounded bg-surface-2 animate-pulse" />
            <div className="h-64 rounded bg-surface-2 animate-pulse" />
          </div>
        )}

        {state === "error" && (
          <div role="alert" className="mt-10 border border-slate-700 rounded-md p-5">
            <p className="font-medium">The figures could not be loaded</p>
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

        {state === "ready" && metrics && (
          <div className="mt-10 space-y-14">
            <section aria-labelledby="counts">
              <h2 id="counts" className="text-sm font-medium text-muted">
                Last 24 hours
              </h2>
              <dl className="mt-3 grid sm:grid-cols-5 border-t border-border">
                <Figure label="Signed in" value={metrics.signed_in_24h} note="by rhythm alone" />
                <Figure label="Asked for a code" value={metrics.asked_for_code_24h} note="rhythm unclear" />
                <Figure label="Declined" value={metrics.declined_24h} note="rhythm far off" />
                <Figure label="Live sessions" value={metrics.active_sessions} note="active in 15 minutes" />
                <Figure label="Accounts" value={metrics.accounts} note="not deleted" />
              </dl>
            </section>

            {notice && <AuthInlineMessage tone={notice.tone}>{notice.text}</AuthInlineMessage>}

            <section aria-labelledby="sessions">
              <h2 id="sessions" className="text-xl font-semibold">
                Recent sessions
              </h2>
              {sessions.length === 0 ? (
                <p className="mt-3 text-muted">No sessions have been recorded yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto border-t border-border">
                  <table className="w-full text-left text-sm min-w-[40rem]">
                    <thead>
                      <tr className="text-muted">
                        <th scope="col" className="py-3 pr-4 font-medium">Account</th>
                        <th scope="col" className="py-3 pr-4 font-medium">Role</th>
                        <th scope="col" className="py-3 pr-4 font-medium">Checked with</th>
                        <th scope="col" className="py-3 pr-4 font-medium">Device</th>
                        <th scope="col" className="py-3 font-medium">Last active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((row, i) => (
                        <tr key={`${row.user_id}-${i}`} className="border-t border-border align-middle">
                          <td className="py-3 pr-4 font-medium">{row.username}</td>
                          <td className="py-2 pr-4">
                            <label className="sr-only" htmlFor={`role-${row.user_id}-${i}`}>
                              Role for {row.username}
                            </label>
                            <select
                              id={`role-${row.user_id}-${i}`}
                              value={row.role}
                              disabled={saving === row.user_id}
                              onChange={(e) => void setRole(row, e.target.value)}
                              className="h-11 rounded-md bg-surface border border-slate-700 px-2 text-fg"
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 pr-4 text-muted">{LEVEL[row.level] ?? row.level}</td>
                          <td className="py-3 pr-4 text-muted break-all">{row.device}</td>
                          <td className="py-3 text-muted whitespace-nowrap">{seen(row.last_activity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section aria-labelledby="audit">
              <h2 id="audit" className="text-xl font-semibold">
                Audit log
              </h2>
              <p className="mt-2 text-muted max-w-xl leading-relaxed">
                Every entry holds a hash of the one before it. Checking walks the chain and reports whether any entry was
                changed after it was written.
              </p>
              <button
                type="button"
                onClick={() => void verifyChain()}
                disabled={checking || !sessionId}
                className="keycap mt-4 h-11 px-5 rounded-md border border-slate-700 hover:border-fg font-semibold disabled:opacity-50"
              >
                {checking ? "Checking..." : "Check the chain"}
              </button>
              {chain && (
                <p role="status" className="mt-4 font-medium">
                  {chain.is_valid
                    ? `Intact. ${chain.verified_count} entries checked.`
                    : `Broken. The chain does not hold after ${chain.verified_count} entries.`}
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
