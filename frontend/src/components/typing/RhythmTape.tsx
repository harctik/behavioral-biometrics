"use client";

import type { Stroke } from "@/lib/typing-capture";

export interface TapeKey {
  id?: number;
  key: string;
  hold: number | null;
  gap: number | null;
}

const HOLD_MAX = 220;
const GAP_MAX = 520;

const pct = (value: number | null, max: number) =>
  value === null ? 0 : Math.max(4, Math.min(100, (value / max) * 100));

/**
 * One typed phrase drawn as a tape. Each column is a key: the grey bar is the
 * pause before it, the white bar is how long it was held. The key struck last
 * flashes in the press colour. `reference` marks the enrolled average.
 */
export function RhythmTape({
  keys,
  label,
  reference = false,
  height = 96,
  emptyText = "Nothing typed yet",
  describe,
  only,
}: {
  keys: Array<TapeKey | Stroke>;
  label: string;
  reference?: boolean;
  height?: number;
  emptyText?: string;
  describe?: string;
  /** Draw a single measure, for tapes that hold only holds or only pauses. */
  only?: "hold" | "gap";
}) {
  const last = keys.length - 1;
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between text-xs text-muted mb-2">
        <span className="font-medium text-fg">{label}</span>
        {describe && <span className="tabular-nums">{describe}</span>}
      </figcaption>
      <div
        className={`tape ${reference ? "tape-ref" : ""} ${only ? `tape-only tape-only-${only}` : ""}`}
        style={{ ["--tape-h" as string]: `${height}px` }}
        role="img"
        aria-label={
          keys.length === 0
            ? `${label}: ${emptyText}`
            : `${label}: ${keys.length} keys. Bar height is hold time, light bars are the pause before each key.`
        }
      >
        {keys.length === 0 && (
          <span className="idle-caret self-end mb-px ml-1 w-0.5 h-6 bg-slate-600" aria-hidden="true" />
        )}
        {keys.map((k, i) => (
          <div
            key={`${i}-${"id" in k && k.id !== undefined ? k.id : i}`}
            className={`tape-col is-new ${!reference && i === last ? "is-latest" : ""}`}
            title={`${k.key}: held ${k.hold === null ? "not measured" : `${Math.round(k.hold)} ms`}, pause ${
              k.gap === null ? "none" : `${Math.round(k.gap)} ms`
            }`}
          >
            {only !== "hold" && (
              <span className="tape-gap" style={{ height: `${k.gap === null ? 0 : pct(k.gap, GAP_MAX)}%` }} />
            )}
            {only !== "gap" && (
              <span
                className={`tape-hold ${k.hold === null ? "is-missing" : ""}`}
                style={{ height: `${k.hold === null ? 14 : pct(k.hold, HOLD_MAX)}%` }}
              />
            )}
          </div>
        ))}
      </div>
    </figure>
  );
}
