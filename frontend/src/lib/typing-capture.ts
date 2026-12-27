"use client";

import { useCallback, useMemo, useState } from "react";

/** One key strike in the shape the API reads. Times are milliseconds. */
export interface TypingEvent {
  key: string;
  timestamp: number;
  hold_time?: number;
  flight_time: number;
  is_backspace: boolean;
}

export interface Stroke {
  id: number;
  key: string;
  hold: number | null;
  gap: number | null;
}

/**
 * Records the timing of keys typed into one field.
 *
 * Phone keyboards often report every key as "Unidentified" and give no
 * reliable release time. For those the characters are read from the input
 * event instead, so only the gaps between keys are known and hold is left out.
 * The server scores gaps alone in that case.
 */
export class TypingCapture {
  events: TypingEvent[] = [];
  private pending = new Map<string, number>();
  private pendingIndex = new Map<string, number>();
  private lastRelease: number | null = null;
  private lastPress: number | null = null;
  private sawKeyData = false;
  private onChange: () => void;

  constructor(onChange: () => void = () => {}) {
    this.onChange = onChange;
  }

  get hasHold() {
    return this.events.some((e) => e.hold_time !== undefined);
  }

  reset() {
    this.events = [];
    this.pending.clear();
    this.pendingIndex.clear();
    this.lastRelease = null;
    this.lastPress = null;
    this.sawKeyData = false;
    this.onChange();
  }

  keyDown(e: { key: string; code: string; repeat: boolean; isComposing?: boolean }) {
    if (e.repeat || e.isComposing || e.key === "Unidentified" || e.key === "Process") return;
    if (e.key.length > 1 && e.key !== "Backspace") return;
    this.sawKeyData = true;
    const now = performance.now();
    if (!this.pending.has(e.code)) this.pending.set(e.code, now);
    const idx = this.events.length;
    this.events.push({
      key: e.key,
      timestamp: now,
      flight_time: this.lastRelease === null ? 0 : Math.max(0, now - this.lastRelease),
      is_backspace: e.key === "Backspace",
    });
    this.pendingIndex.set(e.code, idx);
    this.lastPress = now;
    this.onChange();
  }

  keyUp(e: { code: string }) {
    const idx = this.pendingIndex.get(e.code);
    const started = this.pending.get(e.code);
    if (idx === undefined || started === undefined) return;
    const now = performance.now();
    this.events[idx].hold_time = Math.max(0, now - started);
    this.pending.delete(e.code);
    this.pendingIndex.delete(e.code);
    this.lastRelease = now;
    this.onChange();
  }

  /** Fallback for keyboards that do not report keys: read the typed character. */
  inserted(data: string | null, inputType: string) {
    if (this.sawKeyData || inputType.startsWith("insertFromPaste") || inputType.startsWith("insertFromDrop")) return;
    const now = performance.now();
    if (inputType === "deleteContentBackward") {
      this.events.push({ key: "Backspace", timestamp: now, flight_time: 0, is_backspace: true });
      this.onChange();
      return;
    }
    if (!data) return;
    for (const char of data) {
      this.events.push({
        key: char,
        timestamp: now,
        flight_time: this.lastPress === null ? 0 : Math.max(0, now - this.lastPress),
        is_backspace: false,
      });
    }
    this.lastPress = now;
    this.onChange();
  }

  strokes(): Stroke[] {
    const out: Stroke[] = [];
    let previous: TypingEvent | null = null;
    this.events.forEach((event, id) => {
      if (event.is_backspace) {
        previous = null;
        return;
      }
      const gap = previous ? event.timestamp - previous.timestamp : null;
      out.push({
        id,
        key: event.key === " " ? "space" : event.key,
        hold: event.hold_time ?? null,
        gap: gap !== null && gap > 0 && gap < 1500 ? gap : null,
      });
      previous = event;
    });
    return out;
  }
}

/** Field handlers plus the live strokes, ready to spread on an <input>. */
export function useTypingCapture() {
  const [version, setVersion] = useState(0);
  const [c] = useState(() => new TypingCapture(() => setVersion((n) => n + 1)));

  const handlers = useMemo(
    () => ({
      onKeyDown: (e: React.KeyboardEvent) =>
        c.keyDown({ key: e.key, code: e.code, repeat: e.repeat, isComposing: e.nativeEvent.isComposing }),
      onKeyUp: (e: React.KeyboardEvent) => c.keyUp({ code: e.code }),
      onInput: (e: React.FormEvent<HTMLInputElement>) => {
        const native = e.nativeEvent as InputEvent;
        c.inserted(native.data ?? null, native.inputType ?? "");
      },
    }),
    [c]
  );

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const strokes = useMemo(() => c.strokes(), [c, version]);
  const reset = useCallback(() => c.reset(), [c]);
  return { capture: c, handlers, strokes, reset };
}
