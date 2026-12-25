"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { useTypingCapture } from "@/lib/typing-capture";

type Capture = ReturnType<typeof useTypingCapture>;

/** The phrase to type, with each character marked as it is typed. */
export function PhraseLine({ phrase, typed }: { phrase: string; typed: string }) {
  return (
    <p className="font-mono text-[17px] sm:text-lg leading-relaxed tracking-tight break-words" aria-label={phrase}>
      {[...phrase].map((char, i) => {
        const state = i >= typed.length ? "todo" : typed[i] === char ? "ok" : "bad";
        return (
          <span
            key={i}
            aria-hidden="true"
            className={cn(
              state === "todo" && "text-slate-500",
              state === "ok" && "text-fg",
              state === "bad" && "text-accent-danger underline decoration-2 underline-offset-4",
              i === typed.length && "border-b-2 border-press"
            )}
          >
            {char}
          </span>
        );
      })}
    </p>
  );
}

/** A single text box that records key timing. Paste is allowed but carries no rhythm. */
export function PhraseInput({
  value,
  onChange,
  capture,
  disabled,
  onEnter,
  label = "Type the phrase above",
}: {
  value: string;
  onChange: (value: string) => void;
  capture: Capture;
  disabled?: boolean;
  onEnter?: () => void;
  label?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-fg mb-2">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        disabled={disabled}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="go"
        className="w-full h-12 rounded-md px-3.5 font-mono text-base"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          capture.handlers.onKeyDown(e);
          if (e.key === "Enter" && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        onKeyUp={capture.handlers.onKeyUp}
        onInput={capture.handlers.onInput}
      />
    </div>
  );
}
