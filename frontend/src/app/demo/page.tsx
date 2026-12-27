"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Wordmark } from "@/components/Mark";
import { Footer } from "@/components/Footer";
import { ServerStatus, useServerReady } from "@/components/ServerStatus";
import { PhraseInput, PhraseLine } from "@/components/typing/PhraseField";
import { RhythmTape, type TapeKey } from "@/components/typing/RhythmTape";
import { AttemptChart, ScoreFlap, type Attempt } from "@/components/typing/ScoreFlap";
import { useTypingCapture, type TypingEvent } from "@/lib/typing-capture";
import { cn } from "@/lib/utils";

const PHRASE = "pack my box with five dozen liquor jugs";
const SAMPLES_NEEDED = 3;

interface Verdict {
  decision: "allow" | "step_up" | "block";
  reason: string;
  score: number | null;
  allow_at: number;
  block_below: number;
  timing?: "holds_and_gaps" | "gaps_only";
  track?: { key: string; hold: number | null; gap: number | null; enrolled_hold: number | null; enrolled_gap: number | null }[];
}

const OUTCOME: Record<Verdict["decision"], { title: string; line: string }> = {
  allow: { title: "Signed in", line: "Your rhythm is close enough to the enrolled one." },
  step_up: { title: "Asked for a second step", line: "Not clearly you and not clearly someone else, so a real sign-in would ask for a code." },
  block: { title: "Declined", line: "The rhythm is too far from the enrolled one." },
};

export default function DemoPage() {
  const server = useServerReady();
  const typing = useTypingCapture();
  const fieldRef = useRef<HTMLDivElement>(null);

  const [token, setToken] = useState<string | null>(null);
  const [samples, setSamples] = useState<TypingEvent[][]>([]);
  const [typed, setTyped] = useState("");
  const [typedTexts, setTypedTexts] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [stamp, setStamp] = useState(0);

  const enrolled = token !== null;

  async function call(path: string, body: unknown) {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { res, json };
  }

  async function submit() {
    if (busy) return;
    const text = typed;
    const events = typing.capture.events.map((e) => ({ ...e }));
    setError("");

    if (!enrolled) {
      if (text.trim().toLowerCase() !== PHRASE) {
        setError("That does not match the phrase. Type it again.");
        setTyped("");
        typing.reset();
        return;
      }
      const nextSamples = [...samples, events];
      const nextTexts = [...typedTexts, text];
      setSamples(nextSamples);
      setTypedTexts(nextTexts);
      setTyped("");
      typing.reset();
      if (nextSamples.length < SAMPLES_NEEDED) {
        fieldRef.current?.querySelector("input")?.focus();
        return;
      }
      setBusy(true);
      try {
        const { res, json } = await call("/api/demo/enrol", { phrase: PHRASE, samples: nextSamples, typed_texts: nextTexts });
        if (!res.ok) {
          setError(json.error || "Enrolment failed. Try again.");
          setSamples([]);
          setTypedTexts([]);
          return;
        }
        setToken(json.data.token);
        window.setTimeout(() => fieldRef.current?.querySelector("input")?.focus(), 50);
      } catch {
        setError("The server could not be reached. Check your connection and try again.");
        setSamples([]);
        setTypedTexts([]);
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const { res, json } = await call("/api/demo/check", { token, events, typed_text: text });
      if (res.status === 401) {
        restart("The demo profile expired. Enrol again.");
        return;
      }
      if (!res.ok) {
        setError(
          json.code === "TEXT_MISMATCH" ? "That was not the enrolled phrase, so it was not scored. Type it again." : json.error || "The attempt could not be checked."
        );
        setTyped("");
        typing.reset();
        return;
      }
      const v: Verdict = json.data.verdict;
      setVerdict(v);
      setStamp((n) => n + 1);
      setAttempts((prev) => [...prev, { n: prev.length + 1, score: v.score, decision: v.decision }]);
      setTyped("");
      typing.reset();
      fieldRef.current?.querySelector("input")?.focus();
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function restart(message = "") {
    setToken(null);
    setSamples([]);
    setTypedTexts([]);
    setAttempts([]);
    setVerdict(null);
    setTyped("");
    setError(message);
    typing.reset();
  }

  const track = verdict?.track ?? [];
  const enrolledTape: TapeKey[] = track.map((t) => ({ key: t.key, hold: t.enrolled_hold, gap: t.enrolled_gap }));
  const attemptTape: TapeKey[] = track.map((t) => ({ key: t.key, hold: t.hold, gap: t.gap }));
  const ready = typed.length >= PHRASE.length - 4 && !busy;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/" aria-label="AetherAuth home">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-3 sm:gap-5 text-sm">
            <Link href="/login" className="type-link text-slate-300 hover:text-fg h-11 inline-flex items-center">
              Sign in
            </Link>
            <Link href="/signup" className="keycap font-semibold bg-fg text-black hover:bg-white px-3 sm:px-4 h-11 inline-flex items-center rounded-md">
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-12 lg:py-16 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-12 lg:gap-16 keyed">
        <section aria-labelledby="demo-title">
          <h1 id="demo-title" className="page-title text-4xl sm:text-5xl font-semibold tracking-tight">
            {enrolled ? "Now try to get in" : "Teach it your rhythm"}
          </h1>
          <p className="mt-4 text-muted leading-relaxed max-w-md">
            {enrolled
              ? "Type the same phrase again. The server scores the timing against the three samples you gave it. Then hand the keyboard to someone else and compare."
              : "Type the phrase below three times. No account is made and nothing is stored: the profile lives in a signed token in this tab for two hours."}
          </p>

          <div className="mt-8">
            <ServerStatus {...server} />
            {!enrolled && (
              <ol className="flex gap-2 mb-4" aria-label="Progress">
                {Array.from({ length: SAMPLES_NEEDED }, (_, i) => (
                  <li key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i < samples.length ? "bg-press" : "bg-slate-800")}>
                    <span className="sr-only">
                      Sample {i + 1} {i < samples.length ? "done" : "not yet typed"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <div className="space-y-6">
              <PhraseLine phrase={PHRASE} typed={typed} />
              <div ref={fieldRef}>
                <PhraseInput value={typed} onChange={setTyped} capture={typing} disabled={busy || server.state === "failed"} onEnter={() => void submit()} />
              </div>
              <RhythmTape keys={typing.strokes} label="What you are typing now" height={72} />
              {typing.capture.events.length > 0 && !typing.capture.hasHold && (
                <p className="text-sm text-muted">
                  This keyboard does not report how long keys are held, so only the pauses between keys are measured.
                </p>
              )}
              <div aria-live="polite">{error && <p className="text-sm text-accent-danger">{error}</p>}</div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={!ready}
                  className="keycap h-12 px-6 rounded-md bg-fg text-black font-semibold hover:bg-white disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {enrolled ? "Check my rhythm" : samples.length + 1 >= SAMPLES_NEEDED ? "Finish enrolling" : "Next sample"}
                </button>
                {enrolled && (
                  <button
                    type="button"
                    onClick={() => restart()}
                    className="h-12 px-6 rounded-md border border-slate-700 hover:border-fg font-semibold"
                  >
                    Enrol again
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="readout-title" className="lg:border-l lg:border-border lg:pl-16">
          <h2 id="readout-title" className="text-sm font-medium text-muted">
            What the server saw
          </h2>
          {!verdict ? (
            <p className="mt-4 text-muted leading-relaxed max-w-md">
              {enrolled
                ? "Your first check will appear here: your enrolled rhythm on one tape, this attempt on the other, and the score between them."
                : "After three samples the server keeps the average hold of each key and the average pause between each pair of keys. Checks show up here."}
            </p>
          ) : (
            <div className="mt-4 space-y-8" aria-live="polite">
              <div>
                <div className="text-5xl sm:text-6xl flap-score">
                  <ScoreFlap score={verdict.score} stamp={stamp} />
                </div>
                <p className={cn("mt-4 text-xl font-medium", verdict.decision === "block" && "text-accent-danger")}>
                  {OUTCOME[verdict.decision].title}
                </p>
                <p className="mt-1 text-muted">{OUTCOME[verdict.decision].line}</p>
                <p className="mt-1 text-sm text-muted tabular-nums">
                  Signs in at {verdict.allow_at.toFixed(2)} or above. Declined below {verdict.block_below.toFixed(2)}.
                  {verdict.timing === "gaps_only" && " Scored on pauses only."}
                </p>
              </div>

              {track.length > 0 && (
                <div className="space-y-5">
                  <RhythmTape keys={enrolledTape} label="Enrolled rhythm" reference height={80} />
                  <RhythmTape keys={attemptTape} label="This attempt" height={80} />
                </div>
              )}

              <div>
                <h3 className="text-sm font-medium text-muted mb-2">Every attempt so far</h3>
                <AttemptChart attempts={attempts} allowAt={verdict.allow_at} blockBelow={verdict.block_below} />
              </div>
            </div>
          )}
        </section>
      </div>
      <Footer />
    </div>
  );
}
