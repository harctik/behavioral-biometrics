"use client";

/**
 * A match score shown as flap digits. Each digit drops in when the score
 * changes, one after another, like a departures board.
 */
export function ScoreFlap({ score, stamp }: { score: number | null; stamp: number }) {
  const text = score === null ? "-.--" : score.toFixed(2);
  return (
    <span className="flap-row" role="text" aria-label={score === null ? "No score" : `Match ${text}`}>
      {[...text].map((ch, i) => (
        <span key={`${stamp}-${i}`} className="flap" style={{ animationDelay: `${i * 70}ms` }} aria-hidden="true">
          {ch}
        </span>
      ))}
    </span>
  );
}

export interface Attempt {
  n: number;
  score: number | null;
  decision: "allow" | "step_up" | "block";
}

/**
 * Every attempt's score in order, with the two decision lines drawn where the
 * server puts them. Nothing here is interpolated: one mark per attempt.
 */
export function AttemptChart({
  attempts,
  allowAt,
  blockBelow,
}: {
  attempts: Attempt[];
  allowAt: number;
  blockBelow: number;
}) {
  const W = 480;
  const H = 150;
  const top = 12;
  const bottom = 22;
  const y = (v: number) => top + (1 - Math.max(0, Math.min(1, v))) * (H - top - bottom);
  const slot = Math.min(56, (W - 70) / Math.max(attempts.length, 1));
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label={`Match score of each attempt. Signs in at ${allowAt.toFixed(2)} or above, declined below ${blockBelow.toFixed(2)}. ${attempts.length} attempts so far.`}
    >
      <line x1="44" x2={W} y1={y(allowAt)} y2={y(allowAt)} stroke="#4a4a47" strokeDasharray="3 4" />
      <line x1="44" x2={W} y1={y(blockBelow)} y2={y(blockBelow)} stroke="#4a4a47" strokeDasharray="3 4" />
      <line x1="44" x2={W} y1={y(0)} y2={y(0)} stroke="#383836" />
      <text x="0" y={y(allowAt) + 4} fill="#9a9a96" fontSize="12">
        {allowAt.toFixed(2)}
      </text>
      <text x="0" y={y(blockBelow) + 4} fill="#9a9a96" fontSize="12">
        {blockBelow.toFixed(2)}
      </text>
      {attempts.map((a, i) => {
        const x = 56 + i * slot;
        const score = a.score ?? 0;
        const color = a.decision === "allow" ? "#f4f4f2" : a.decision === "block" ? "#e5675c" : "#9a9a96";
        return (
          <g key={a.n}>
            <rect
              className="chart-bar"
              x={x}
              width={Math.min(26, slot - 8)}
              y={y(score)}
              height={y(0) - y(score)}
              fill={color}
              style={{ animationDelay: "0ms" }}
            />
            <text x={x + Math.min(26, slot - 8) / 2} y={H - 6} fill="#9a9a96" fontSize="12" textAnchor="middle">
              {a.n}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
