"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";
import { writeHeaders } from "@/lib/auth-utils";

type Notice = { tone: "error" | "success"; text: string } | null;

async function send(path: string, body: unknown): Promise<Notice> {
  try {
    const res = await fetch(path, { method: "PUT", headers: await writeHeaders(), body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { tone: "success", text: data.message || "Saved." };
    const raw = typeof data.error === "string" ? data.error : data.error?.message;
    return { tone: "error", text: raw || "That did not work. Check the details and try again." };
  } catch {
    return { tone: "error", text: "The server could not be reached. Try again." };
  }
}

export default function AccountPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [emailNotice, setEmailNotice] = useState<Notice>(null);
  const [savingEmail, setSavingEmail] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((u) => {
        if (!u) return;
        setUsername(u.username ?? "");
        setEmail(u.email ?? "");
      })
      .catch(() => {});
  }, []);

  async function saveEmail(e: React.FormEvent) {
    e.preventDefault();
    setSavingEmail(true);
    setEmailNotice(await send("/api/v1/user/profile", { email }));
    setSavingEmail(false);
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (next !== again) {
      setPasswordNotice({ tone: "error", text: "The new passwords do not match." });
      return;
    }
    setSavingPassword(true);
    const result = await send("/api/v1/user/password", { currentPassword: current, newPassword: next });
    setPasswordNotice(result);
    if (result?.tone === "success") {
      setCurrent("");
      setNext("");
      setAgain("");
    }
    setSavingPassword(false);
  }

  const button =
    "h-11 px-5 rounded-md bg-fg text-black font-semibold text-sm hover:bg-white disabled:opacity-50 inline-flex items-center gap-2";

  return (
    <div className="mx-auto max-w-4xl px-5 sm:px-8 py-10 keyed">
      <h1 className="page-title text-3xl font-semibold tracking-tight">Account</h1>
      <p className="mt-2 text-muted">Signed in as {username || "..."}.</p>

      <form onSubmit={saveEmail} className="mt-10 max-w-sm space-y-4">
        <h2 className="text-lg font-medium">Email</h2>
        <div>
          <label htmlFor="email" className="block text-sm font-medium mb-2">
            Email address
          </label>
          <AuthInput id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {emailNotice && <AuthInlineMessage tone={emailNotice.tone}>{emailNotice.text}</AuthInlineMessage>}
        <button type="submit" disabled={savingEmail || !email} className={button}>
          {savingEmail && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save email
        </button>
      </form>

      <form onSubmit={savePassword} className="mt-14 max-w-sm space-y-4">
        <h2 className="text-lg font-medium">Password</h2>
        <div>
          <label htmlFor="current" className="block text-sm font-medium mb-2">
            Current password
          </label>
          <AuthInput id="current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div>
          <label htmlFor="next" className="block text-sm font-medium mb-2">
            New password
          </label>
          <AuthInput id="next" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          <p className="mt-2 text-sm text-muted">
            At least 8 characters with upper and lower case, a digit and one of @ $ ! % * ? &amp;.
          </p>
        </div>
        <div>
          <label htmlFor="again" className="block text-sm font-medium mb-2">
            New password again
          </label>
          <AuthInput id="again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </div>
        {passwordNotice && <AuthInlineMessage tone={passwordNotice.tone}>{passwordNotice.text}</AuthInlineMessage>}
        <button type="submit" disabled={savingPassword || !current || !next || !again} className={button}>
          {savingPassword && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Change password
        </button>
      </form>
    </div>
  );
}
