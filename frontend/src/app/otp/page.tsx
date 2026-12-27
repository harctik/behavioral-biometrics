"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";
import { isValidOtp, normalizeOtp } from "@/lib/otp";
import { usePageExit } from "@/lib/use-page-exit";

const DEFAULT_TTL = 120;

type Notice = { tone: "error" | "success" | "info"; text: string } | null;

export default function OtpPage() {
  const { go, leaving } = usePageExit();
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(true);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [remaining, setRemaining] = useState(0);
  const [shownCode, setShownCode] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const started = useRef(false);

  const stopTimer = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);

  const startTimer = useCallback(
    (seconds: number) => {
      stopTimer();
      setRemaining(seconds);
      timer.current = setInterval(() => {
        setRemaining((s) => {
          if (s <= 1) {
            stopTimer();
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    },
    [stopTimer]
  );

  const sendCode = useCallback(async () => {
    setSending(true);
    setNotice(null);
    setShownCode(null);
    setOtp("");
    try {
      const res = await fetch("/api/auth/send-otp-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSent(false);
        setNotice({ tone: "error", text: data.error ?? "The code could not be sent." });
        return;
      }
      setSent(true);
      // Only a server running on the developer's own machine ever returns the code.
      if (data.dev_mode && data.otp_code) setShownCode(String(data.otp_code));
      startTimer(Number(data.ttl_seconds) || DEFAULT_TTL);
    } catch {
      setSent(false);
      setNotice({ tone: "error", text: "The server could not be reached. Try again in a moment." });
    } finally {
      setSending(false);
    }
  }, [startTimer]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void sendCode();
    return stopTimer;
  }, [sendCode, stopTimer]);

  const expired = sent && remaining === 0;
  const clock = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const code = normalizeOtp(otp);
    if (!isValidOtp(code)) {
      setNotice({ tone: "error", text: "Enter the 6 digits of the code." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/mfa-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        stopTimer();
        go("/dashboard");
        return;
      }
      setNotice({ tone: "error", text: data.error ?? "That code was not accepted." });
    } catch {
      setNotice({ tone: "error", text: "The server could not be reached. Try again in a moment." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Enter your code"
      subtitle="Your typing was not clearly yours and not clearly someone else's, so a one-time code decides it."
    >
      <form onSubmit={submit} className={`space-y-5 ${leaving ? "page-out" : ""}`} noValidate>
        {notice && <AuthInlineMessage tone={notice.tone}>{notice.text}</AuthInlineMessage>}

        {shownCode && !expired && (
          <div className="border border-slate-700 rounded-md p-4">
            <p className="text-sm text-muted">
              No email service is connected to this server, so the code is shown here. It is only shown when the server
              runs on your own machine.
            </p>
            <button
              type="button"
              onClick={() => setOtp(shownCode)}
              className="keycap mt-3 w-full h-12 rounded-md border border-slate-700 hover:border-press font-mono text-2xl tracking-[0.4em] tabular-nums"
              aria-label={`Fill in the code ${shownCode.split("").join(" ")}`}
            >
              {shownCode}
            </button>
          </div>
        )}

        <div>
          <label htmlFor="otp-input" className="block text-sm font-semibold mb-2">
            Six-digit code
          </label>
          <AuthInput
            id="otp-input"
            name="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(normalizeOtp(e.target.value))}
            disabled={expired || sending || !sent}
            className="h-12 text-center font-mono text-xl tracking-[0.5em] tabular-nums"
            aria-describedby="otp-clock"
          />
          <p id="otp-clock" className="mt-2 text-sm text-muted" aria-live="polite">
            {sending
              ? "Sending the code..."
              : !sent
                ? "No code was sent."
                : expired
                  ? "The code has expired."
                  : (
                    <>
                      Sent to your email address. Expires in <span className="font-mono tabular-nums">{clock}</span>.
                    </>
                  )}
          </p>
        </div>

        {!expired && sent && (
          <AuthButton type="submit" disabled={busy || sending}>
            {busy ? "Checking..." : "Continue"}
          </AuthButton>
        )}

        {(expired || !sent) && !sending && (
          <AuthButton type="button" onClick={sendCode}>
            Send a new code
          </AuthButton>
        )}

        {!expired && sent && (
          <button
            type="button"
            onClick={sendCode}
            className="type-link w-full h-11 text-sm text-muted hover:text-fg"
          >
            Send a new code
          </button>
        )}

        <p className="text-center text-sm text-muted">
          Wrong account?{" "}
          <Link href="/login" className="type-link text-fg">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
