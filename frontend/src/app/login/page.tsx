"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";
import { PhraseInput, PhraseLine } from "@/components/typing/PhraseField";
import { RhythmTape, type TapeKey } from "@/components/typing/RhythmTape";
import { ServerStatus, useServerReady } from "@/components/ServerStatus";
import { useTypingCapture } from "@/lib/typing-capture";
import { safeRedirect, usePageExit } from "@/lib/use-page-exit";

type Step = "credentials" | "typing" | "blocked";

interface Challenge {
  token: string;
  phrase: string;
  samples: number;
  required: number;
  active: boolean;
}

interface TrackRow {
  key: string;
  hold: number | null;
  gap: number | null;
  enrolled_hold: number | null;
  enrolled_gap: number | null;
}

interface Verdict {
  score: number | null;
  allow_at: number;
  timing?: string;
  track?: TrackRow[];
}

function LoginFlow() {
  const params = useSearchParams();
  const server = useServerReady();
  const { go, leaving } = usePageExit();
  const typing = useTypingCapture();

  const [step, setStep] = useState<Step>("credentials");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const phraseRef = useRef<HTMLDivElement>(null);

  const destination = safeRedirect(params.get("redirect"));

  useEffect(() => {
    if (step === "typing") phraseRef.current?.querySelector("input")?.focus();
  }, [step]);

  const startOver = useCallback(() => {
    setStep("credentials");
    setChallenge(null);
    setTyped("");
    setPassword("");
    setVerdict(null);
    setError("");
    typing.reset();
  }, [typing]);

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          res.status === 429
            ? "Too many attempts. Wait a minute and try again."
            : body.error || "Sign in failed."
        );
        return;
      }
      setChallenge({
        token: body.challenge_token,
        phrase: body.typing_prompt,
        samples: body.typing?.samples ?? 0,
        required: body.typing?.samples_required ?? 3,
        active: Boolean(body.typing?.active),
      });
      setPassword("");
      typing.reset();
      setTyped("");
      setStep("typing");
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTyping() {
    if (busy || !challenge) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge_token: challenge.token,
          typed_text: typed,
          behavioral_data: { keystroke_events: typing.capture.events },
        }),
      });
      const body = await res.json().catch(() => ({}));

      if (res.ok) {
        go(body.mfa_required ? "/otp" : destination);
        return;
      }
      if (res.status === 403) {
        setVerdict(body.verification ?? null);
        setStep("blocked");
        return;
      }
      if (res.status === 400) {
        // A typing slip keeps the challenge: clear the field and try again.
        setError(body.error || "That does not match the phrase. Type it again.");
        setTyped("");
        typing.reset();
        return;
      }
      if (res.status === 401) {
        startOver();
        setError("That attempt expired. Enter your details again.");
        return;
      }
      setError(body.error || "Verification failed.");
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const ready = challenge !== null && typed.trim().length >= Math.floor(challenge.phrase.length * 0.8);

  return (
    <div className={leaving ? "page-out" : undefined}>
      {step === "credentials" && (
        <AuthShell title="Sign in" subtitle="Your password first, then a short phrase typed the way you type it.">
          <ServerStatus {...server} />
          <form onSubmit={submitCredentials} className="space-y-5" noValidate>
            <div>
              <label htmlFor="username" className="block text-sm font-medium mb-2">
                Username or email
              </label>
              <AuthInput
                id="username"
                name="username"
                autoComplete="username"
                autoCapitalize="off"
                spellCheck={false}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                <Link href="/forgot-password" className="type-link text-sm text-muted hover:text-fg">
                  Forgot password
                </Link>
              </div>
              <div className="relative">
                <AuthInput
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className="pr-12"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
            </div>
            {error && <AuthInlineMessage tone="error">{error}</AuthInlineMessage>}
            <AuthButton type="submit" disabled={busy || !username.trim() || !password}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busy ? "Checking" : "Continue"}
            </AuthButton>
          </form>
          <p className="mt-8 text-sm text-muted">
            New here?{" "}
            <Link href="/signup" className="type-link text-fg">
              Create an account
            </Link>
          </p>
        </AuthShell>
      )}

      {step === "typing" && challenge && (
        <AuthShell
          title="Type this phrase"
          subtitle={
            challenge.active
              ? "It is compared with the rhythm you enrolled: how long you hold each key and the pause between keys."
              : `Your rhythm is still being learned (${challenge.samples} of ${challenge.required} sign-ins). Until then this step cannot lock you out.`
          }
        >
          <div className="space-y-6">
            <PhraseLine phrase={challenge.phrase} typed={typed} />
            <div ref={phraseRef}>
              <PhraseInput
                value={typed}
                onChange={setTyped}
                capture={typing}
                disabled={busy}
                onEnter={() => ready && void submitTyping()}
              />
            </div>
            <RhythmTape keys={typing.strokes} label="Your typing so far" height={72} />
            {error && <AuthInlineMessage tone="error">{error}</AuthInlineMessage>}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={startOver}
                disabled={busy}
                className="h-11 px-4 rounded-md border border-slate-700 text-sm text-muted hover:text-fg hover:border-fg transition-colors"
              >
                Start over
              </button>
              <AuthButton type="button" onClick={() => void submitTyping()} disabled={busy || !ready}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {busy ? "Checking" : "Sign in"}
              </AuthButton>
            </div>
          </div>
        </AuthShell>
      )}

      {step === "blocked" && (
        <AuthShell
          title="You were not signed in"
          subtitle="The rhythm of that phrase was too far from the one enrolled for this account."
        >
          <BlockedTracks verdict={verdict} />
          <div className="mt-8 space-y-3">
            <AuthButton type="button" onClick={startOver}>
              Start over
            </AuthButton>
            <p className="text-sm text-muted leading-relaxed">
              A different keyboard, an injury or typing in a hurry can all shift your rhythm. If this keeps
              happening on your own device,{" "}
              <Link href="/account-recovery" className="type-link text-fg">
                recover your account
              </Link>
              .
            </p>
          </div>
        </AuthShell>
      )}
    </div>
  );
}

function BlockedTracks({ verdict }: { verdict: Verdict | null }) {
  const track = verdict?.track ?? [];
  if (track.length === 0) return null;
  const enrolled: TapeKey[] = track.map((t) => ({ key: t.key, hold: t.enrolled_hold, gap: t.enrolled_gap }));
  const live: TapeKey[] = track.map((t) => ({ key: t.key, hold: t.hold, gap: t.gap }));
  return (
    <div className="space-y-5">
      <RhythmTape keys={enrolled} label="Enrolled rhythm" reference height={72} />
      <RhythmTape keys={live} label="This attempt" height={72} />
      {verdict?.score !== null && verdict?.score !== undefined && (
        <p className="text-sm text-muted tabular-nums">
          Match {verdict.score.toFixed(2)}. Needs {verdict.allow_at.toFixed(2)} to sign in.
        </p>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFlow />
    </Suspense>
  );
}
