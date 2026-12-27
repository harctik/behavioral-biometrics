"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Wordmark } from "@/components/Mark";
import { AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";
import { authHeaders, writeHeaders } from "@/lib/auth-utils";
import { usePageExit } from "@/lib/use-page-exit";

const stored = [
  ["Account", "Username, email address and a salted hash of your password. The password itself is never kept."],
  [
    "Typing profile",
    "For each key, the average hold time and how many times it was seen. For each pair of keys, the average pause. No text, only timings.",
  ],
  ["Sign-in checks", "The time, the decision, the score and the reason for each of your recent sign-ins. No timings."],
  ["Sessions", "The IP address and browser description of each session, kept so a session can be ended."],
];

const notStored = [
  "What you typed in the phrase field, beyond a typo check at the moment you type it.",
  "Pointer movement, scrolling or anything outside the typing fields.",
  "The demo page: it keeps your timings in a signed token for two hours and writes nothing to a database.",
];

type Me = { session_id?: string; authenticated?: boolean; username?: string };

export default function PrivacyPage() {
  const { go } = usePageExit();
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState<"" | "export" | "delete">("");
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/auth/me?optional=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => live && setMe(data))
      .catch(() => live && setMe(null))
      .finally(() => live && setChecked(true));
    return () => {
      live = false;
    };
  }, []);

  const signedIn = Boolean(me?.authenticated && me.session_id);

  const download = async () => {
    setBusy("export");
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/compliance/dsar?session_id=${encodeURIComponent(me?.session_id ?? "")}`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error();
      const blob = new Blob([JSON.stringify(await res.json(), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "aetherauth-my-data.json";
      link.click();
      URL.revokeObjectURL(url);
      setMessage({ tone: "success", text: "Your data was downloaded." });
    } catch {
      setMessage({ tone: "error", text: "The export failed. Try again in a moment." });
    } finally {
      setBusy("");
    }
  };

  const erase = async () => {
    setBusy("delete");
    setMessage(null);
    try {
      const res = await fetch("/api/v1/compliance/anonymize", {
        method: "POST",
        headers: await writeHeaders(),
        body: JSON.stringify({ session_id: me?.session_id, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(typeof body.error === "string" ? body.error : "");
      }
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      go("/");
    } catch (err) {
      setBusy("");
      setPassword("");
      setMessage({
        tone: "error",
        text: err instanceof Error && err.message ? err.message : "The account could not be deleted. Try again in a moment.",
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-fg">
      <header className="border-b border-border">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 h-16 flex items-center">
          <Link href="/" aria-label="AetherAuth home">
            <Wordmark />
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-5 sm:px-8 py-14">
        <h1 className="keyed text-4xl font-semibold tracking-tight">Privacy</h1>
        <p className="mt-4 text-muted leading-relaxed max-w-2xl">
          AetherAuth is a demonstration project. This is exactly what the server keeps about you, and how to remove it.
        </p>

        <h2 className="mt-12 text-xl font-semibold">What is kept</h2>
        <dl className="mt-4 border-t border-border">
          {stored.map(([name, detail]) => (
            <div key={name} className="grid sm:grid-cols-[10rem_1fr] gap-1 sm:gap-6 py-4 border-b border-border">
              <dt className="font-semibold">{name}</dt>
              <dd className="text-muted leading-relaxed">{detail}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mt-12 text-xl font-semibold">What is not kept</h2>
        <ul className="mt-4 space-y-3 text-muted leading-relaxed">
          {notStored.map((line) => (
            <li key={line} className="flex gap-4">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-[1px] bg-slate-500" />
              {line}
            </li>
          ))}
        </ul>

        <h2 className="mt-12 text-xl font-semibold">Your copy of it</h2>
        {!checked ? (
          <p className="mt-4 text-muted" role="status">
            Checking whether you are signed in.
          </p>
        ) : !signedIn ? (
          <p className="mt-4 text-muted leading-relaxed">
            <Link href="/login?redirect=/privacy" className="type-link text-fg">
              Sign in
            </Link>{" "}
            to download your data or delete your account.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {message && <AuthInlineMessage tone={message.tone}>{message.text}</AuthInlineMessage>}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={download}
                disabled={busy !== ""}
                className="keycap h-11 px-5 rounded-md border border-slate-700 hover:border-fg font-semibold disabled:opacity-50"
              >
                {busy === "export" ? "Preparing..." : "Download my data"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={busy !== "" || confirming}
                className="h-11 px-5 rounded-md border border-slate-700 hover:border-fg font-semibold disabled:opacity-50"
              >
                Delete my account
              </button>
            </div>
            {confirming && (
              <div role="alertdialog" aria-labelledby="erase-title" className="border border-slate-700 rounded-md p-5">
                <h3 id="erase-title" className="font-semibold">
                  Delete this account?
                </h3>
                <p className="mt-2 text-muted leading-relaxed">
                  Your username and email are replaced, your typing profile is erased and you are signed out. This cannot
                  be undone. Sign-in check records stay, without your name.
                </p>
                <label htmlFor="erase-password" className="mt-4 block text-sm font-semibold">
                  Your password
                </label>
                <AuthInput
                  id="erase-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-2"
                  autoFocus
                />
                <div className="mt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={erase}
                    disabled={busy !== "" || password === ""}
                    className="keycap h-11 px-5 rounded-md bg-fg text-black hover:bg-white font-semibold disabled:opacity-50"
                  >
                    {busy === "delete" ? "Deleting..." : "Delete it"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirming(false);
                      setPassword("");
                    }}
                    disabled={busy !== ""}
                    className="h-11 px-5 rounded-md border border-slate-700 hover:border-fg font-semibold"
                  >
                    Keep it
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
