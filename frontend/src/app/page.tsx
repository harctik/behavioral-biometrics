import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Mark, Wordmark } from "@/components/Mark";
import { RhythmDemo } from "@/components/RhythmDemo";
import { Reveal } from "@/components/motion/Reveal";
import { TypedText } from "@/components/motion/TypedText";

const measured = [
  {
    name: "Hold",
    detail: "How long each key stays down, kept per key as an average across your enrolment samples.",
  },
  {
    name: "Pause",
    detail: "The time between letting go of one key and pressing the next, kept per pair of keys.",
  },
];

const outcomes = [
  { name: "Signed in", rule: "Match of 0.70 or higher", detail: "The typing is close enough to the enrolled rhythm." },
  { name: "Asked for a code", rule: "Between 0.35 and 0.70", detail: "Not clearly you and not clearly someone else. A one-time code decides it." },
  { name: "Declined", rule: "Below 0.35", detail: "The rhythm is far from the enrolled one. Nothing is locked: try again." },
];

const limits = [
  "Only typing is measured. There is no pointer tracking, no device fingerprint and no bank behind the demo.",
  "Until an account has three enrolled samples the check cannot decline anyone. Each sign-in then adds another sample.",
  "Phone keyboards often do not report when a key is released. There the server scores pauses only, which is a weaker signal.",
  "The demo server sleeps when idle. The first request after a quiet spell can take up to a minute.",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-bg text-fg">
      <header className="border-b border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/" aria-label="AetherAuth home">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-3 sm:gap-5">
            <Link href="/login" className="type-link text-sm text-slate-300 hover:text-fg h-11 inline-flex items-center">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="keycap text-sm font-semibold bg-fg text-black hover:bg-white px-3 sm:px-4 h-11 inline-flex items-center rounded-md transition-colors"
            >
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <section className="border-b border-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
          <div className="keyed">
            <h1 className="animate-none text-[40px] sm:text-[56px] lg:text-[64px] leading-[1.02] font-semibold tracking-[-0.03em]">
              <TypedText text="Sign in by how you type." startMs={300} />
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-muted max-w-xl">
              AetherAuth learns how long you hold each key and the pause between keys. At sign-in the server compares a
              phrase you type with that rhythm, then lets you in, asks for a code, or declines.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <Link
                href="/demo"
                className="keycap inline-flex items-center justify-center gap-2 bg-fg text-black hover:bg-white font-semibold px-6 h-12 rounded-md transition-colors"
              >
                Try it without an account
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center border border-slate-700 hover:border-fg font-semibold px-6 h-12 rounded-md transition-colors"
              >
                Create an account
              </Link>
            </div>
          </div>

          <div className="keyed">
            <RhythmDemo />
          </div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <Reveal>
            <h2 className="text-3xl font-semibold tracking-tight">Two things are measured</h2>
          </Reveal>
          <dl className="mt-10 border-t border-border">
            {measured.map((m) => (
              <Reveal key={m.name} className="grid md:grid-cols-[1fr_2fr] gap-2 md:gap-8 py-6 border-b border-border">
                <dt className="text-lg font-semibold">{m.name}</dt>
                <dd className="text-muted leading-relaxed max-w-2xl">{m.detail}</dd>
              </Reveal>
            ))}
          </dl>
          <Reveal>
            <p className="mt-6 text-muted max-w-2xl leading-relaxed">
              The text you type is checked for typos and then discarded. Only these timings are kept.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20 grid lg:grid-cols-[1fr_2fr] gap-10">
          <Reveal>
            <Mark className="h-14 w-auto text-fg" />
            <h2 className="mt-6 text-3xl font-semibold tracking-tight">What the server decides</h2>
            <p className="mt-3 text-muted leading-relaxed">After your password, you type the phrase once. The server scores it.</p>
          </Reveal>
          <ol className="space-y-px bg-border border-y border-border">
            {outcomes.map((o, i) => (
              <li key={o.name} className="bg-bg">
                <Reveal className="py-6 flex gap-6">
                  <span className="font-mono text-sm text-muted pt-1">{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{o.name}</h3>
                    <p className="font-mono text-sm text-press mt-0.5">{o.rule}</p>
                    <p className="mt-2 text-muted leading-relaxed">{o.detail}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section>
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <Reveal>
            <h2 className="text-3xl font-semibold tracking-tight">Limits you should know about</h2>
          </Reveal>
          <ul className="mt-8 space-y-4 max-w-2xl">
            {limits.map((l) => (
              <li key={l}>
                <Reveal className="flex gap-4 text-muted leading-relaxed">
                  <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-[1px] bg-slate-500" />
                  {l}
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Footer />
    </div>
  );
}
