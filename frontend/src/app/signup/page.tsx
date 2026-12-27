"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";
import { PhraseInput, PhraseLine } from "@/components/typing/PhraseField";
import { RhythmTape } from "@/components/typing/RhythmTape";
import { ServerStatus, useServerReady } from "@/components/ServerStatus";
import { useTypingCapture, type TypingEvent } from "@/lib/typing-capture";
import { usePageExit } from "@/lib/use-page-exit";
import { cn } from "@/lib/utils";

/** Every account enrols on the same phrase, three times. */
const PHRASE = "pack my box with five dozen liquor jugs";
const SAMPLES_NEEDED = 3;

type Step = "details" | "rhythm" | "done";

const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: "8 or more characters", test: (p) => p.length >= 8 },
  { label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { label: "A digit", test: (p) => /\d/.test(p) },
  { label: "One of @ $ ! % * ? &", test: (p) => /[@$!%*?&]/.test(p) },
];

export default function SignUpPage() {
  const server = useServerReady();
  const { go, leaving } = usePageExit();
  const typing = useTypingCapture();

  const [step, setStep] = useState<Step>("details");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [typed, setTyped] = useState("");
  const [samples, setSamples] = useState<TypingEvent[][]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const phraseRef = useRef<HTMLDivElement>(null);

  const passwordOk = RULES.every((r) => r.test(password));
  const detailsOk = username.trim().length >= 3 && /\S+@\S+\.\S+/.test(email) && passwordOk;

  function continueToRhythm(e: React.FormEvent) {
    e.preventDefault();
    if (!detailsOk) return;
    setError("");
    setStep("rhythm");
    window.setTimeout(() => phraseRef.current?.querySelector("input")?.focus(), 50);
  }

  async function register(all: TypingEvent[][]) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          password,
          enrollment_samples: all,
          enrollment_seed: { typed_prompt: PHRASE, keystroke_events: all[0] },
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = body?.error?.code;
        const message =
          code === "USERNAME_TAKEN" || code === "EMAIL_TAKEN" || code === "USER_EXISTS"
            ? body.error.message
            : res.status === 429
              ? "Too many attempts. Wait a minute and try again."
              : body?.error?.message || "Registration failed. Check your details and try again.";
        setError(message);
        setStep("details");
        setSamples([]);
        return;
      }
      setStep("done");
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function takeSample() {
    if (busy) return;
    const slips = typed.trim().toLowerCase() !== PHRASE;
    if (slips) {
      setError("That does not match the phrase. Type it again.");
      setTyped("");
      typing.reset();
      return;
    }
    setError("");
    const next = [...samples, typing.capture.events.map((ev) => ({ ...ev }))];
    setSamples(next);
    setTyped("");
    typing.reset();
    if (next.length >= SAMPLES_NEEDED) void register(next);
    else phraseRef.current?.querySelector("input")?.focus();
  }

  return (
    <div className={leaving ? "page-out" : undefined}>
      {step === "details" && (
        <AuthShell title="Create an account" subtitle="Next you will type one phrase three times so the app can learn your rhythm.">
          <ServerStatus {...server} />
          <form onSubmit={continueToRhythm} className="space-y-5" noValidate>
            <div>
              <label htmlFor="username" className="block text-sm font-medium mb-2">
                Username
              </label>
              <AuthInput
                id="username"
                autoComplete="username"
                autoCapitalize="off"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-2">
                Email
              </label>
              <AuthInput
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2">
                Password
              </label>
              <div className="relative">
                <AuthInput
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="pr-12"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby="password-rules"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-muted hover:text-fg"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <ul id="password-rules" className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
                {RULES.map((r) => {
                  const ok = r.test(password);
                  return (
                    <li key={r.label} className={cn("flex items-center gap-2", ok ? "text-fg" : "text-muted")}>
                      <span
                        aria-hidden="true"
                        className={cn("h-2 w-2 rounded-[2px]", ok ? "bg-press" : "border border-slate-600")}
                      />
                      {r.label}
                      <span className="sr-only">{ok ? "met" : "not met"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            {error && <AuthInlineMessage tone="error">{error}</AuthInlineMessage>}
            <AuthButton type="submit" disabled={!detailsOk}>
              Continue
            </AuthButton>
          </form>
          <p className="mt-8 text-sm text-muted">
            Already have an account?{" "}
            <Link href="/login" className="type-link text-fg">
              Sign in
            </Link>
          </p>
        </AuthShell>
      )}

      {step === "rhythm" && (
        <AuthShell
          title={`Type it ${SAMPLES_NEEDED} times`}
          subtitle="Type at your normal pace and fix typos with backspace if you need to. Only the rhythm of the letters is kept, not the text you type."
        >
          <div className="space-y-6">
            <ol className="flex gap-2" aria-label="Progress">
              {Array.from({ length: SAMPLES_NEEDED }, (_, i) => (
                <li
                  key={i}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors duration-300",
                    i < samples.length ? "bg-press" : "bg-slate-800"
                  )}
                >
                  <span className="sr-only">
                    Sample {i + 1} {i < samples.length ? "done" : "not yet typed"}
                  </span>
                </li>
              ))}
            </ol>
            <p className="text-sm text-muted tabular-nums">
              Sample {Math.min(samples.length + 1, SAMPLES_NEEDED)} of {SAMPLES_NEEDED}
            </p>
            <PhraseLine phrase={PHRASE} typed={typed} />
            <div ref={phraseRef}>
              <PhraseInput
                value={typed}
                onChange={setTyped}
                capture={typing}
                disabled={busy}
                onEnter={takeSample}
              />
            </div>
            <RhythmTape keys={typing.strokes} label="Your typing so far" height={72} />
            {error && <AuthInlineMessage tone="error">{error}</AuthInlineMessage>}
            <AuthButton type="button" onClick={takeSample} disabled={busy || typed.length < PHRASE.length - 4}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busy ? "Creating your account" : samples.length + 1 >= SAMPLES_NEEDED ? "Create account" : "Next sample"}
            </AuthButton>
          </div>
        </AuthShell>
      )}

      {step === "done" && (
        <AuthShell
          title="Account created"
          subtitle="Your rhythm was saved. It keeps sharpening with each sign-in, and until then the typing step cannot lock you out."
        >
          <AuthButton type="button" onClick={() => go("/login")}>
            Sign in
          </AuthButton>
        </AuthShell>
      )}
    </div>
  );
}
