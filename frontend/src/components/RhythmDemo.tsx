"use client";

import { useState } from "react";
import { RhythmTape } from "@/components/typing/RhythmTape";
import { useTypingCapture } from "@/lib/typing-capture";

const MAX_KEYS = 40;

/**
 * The landing page's one live element: type anything and your own rhythm is
 * drawn as a tape. Every bar is measured from your keys in this browser. It
 * is not sent anywhere.
 */
export function RhythmDemo() {
  const typing = useTypingCapture();
  const [text, setText] = useState("");
  const strokes = typing.strokes.slice(-MAX_KEYS);

  const holds = strokes.filter((s) => s.hold !== null).map((s) => s.hold as number);
  const gaps = strokes.filter((s) => s.gap !== null).map((s) => s.gap as number);
  const mean = (v: number[]) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null);
  const hold = mean(holds);
  const gap = mean(gaps);

  return (
    <div className="border border-slate-800 rounded-lg bg-surface p-5 sm:p-6">
      <label htmlFor="rhythm-input" className="block text-sm font-semibold">
        Type anything and watch your own rhythm
      </label>
      <input
        id="rhythm-input"
        type="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="A few words is enough"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value === "") typing.reset();
        }}
        onKeyDown={typing.handlers.onKeyDown}
        onKeyUp={typing.handlers.onKeyUp}
        onInput={typing.handlers.onInput}
        className="mt-3 w-full h-12 rounded-md px-3.5 text-base placeholder:text-slate-600"
      />

      <div className="mt-6">
        <RhythmTape keys={strokes} label="Your tape" height={132} />
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
        {[
          ["Keys", String(strokes.length)],
          ["Average hold", hold === null ? "none yet" : `${hold} ms`],
          ["Average pause", gap === null ? "none yet" : `${gap} ms`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-mono text-lg tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-sm text-muted leading-relaxed">
        Dark bar: the pause before the key. White bar: how long it was held. The amber bar is the key you pressed last.
        Drawn in this tab from your own key presses and not sent anywhere.
      </p>
    </div>
  );
}
