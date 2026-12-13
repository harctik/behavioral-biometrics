/* Decorative only: a fixed pattern, not a reading of anyone's typing.
   [bar height %, pause before the bar in px, delay in ms] */
const BEATS = [
  [55, 0, 0],
  [85, 3, 110],
  [40, 2, 190],
  [70, 7, 370],
  [100, 3, 450],
  [50, 2, 600],
  [75, 8, 820],
  [35, 2, 890],
  [65, 4, 1030],
];

/** A short run of key strikes in an uneven, human rhythm. */
export function Cadence({ loop = false, className = "" }: { loop?: boolean; className?: string }) {
  return (
    <span className={`cadence ${loop ? "cadence-loop" : ""} ${className}`} aria-hidden="true">
      {BEATS.map(([height, gap, delay]) => (
        <span key={delay} style={{ height: `${height}%`, marginLeft: gap, animationDelay: `${delay}ms` }} />
      ))}
    </span>
  );
}
