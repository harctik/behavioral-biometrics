/* Uneven pauses between keys, in ms. Decorative, not measured from anyone. */
const PAUSES = [70, 45, 115, 60, 85, 40, 150, 55, 95, 50];

/**
 * Reveals text one character at a time with a typist's rhythm. Plain CSS, so it
 * also finishes without script. Screen readers get the whole sentence at once.
 */
export function TypedText({ text, startMs = 0 }: { text: string; startMs?: number }) {
  const words = text.split(" ");
  const offsets = words.map((_, w) => words.slice(0, w).join(" ").length + (w > 0 ? 1 : 0));
  const timeAt = (index: number) =>
    startMs + Array.from({ length: index }, (_, i) => PAUSES[i % PAUSES.length]).reduce((a, b) => a + b, 0);
  const last = text.length - 1;

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, w) => (
          <span key={offsets[w]}>
            {w > 0 && " "}
            <span className="whitespace-nowrap">
              {Array.from(word).map((char, c) => {
                const index = offsets[w] + c;
                return (
                  <span
                    key={index}
                    className={index === last ? "typed typed-last" : "typed"}
                    style={{ "--at": `${timeAt(index)}ms`, "--hold": `${PAUSES[index % PAUSES.length]}ms` } as React.CSSProperties}
                  >
                    {char}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}
