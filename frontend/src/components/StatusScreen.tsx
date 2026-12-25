import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/Mark";

/**
 * Full-height screen for 404s and crashes. The row of keys is the page's
 * one picture: a run of struck keys with one key that never landed.
 */
export function StatusScreen({
  code,
  title,
  children,
  actions,
  missingAt = 5,
}: {
  code: string;
  title: string;
  children?: ReactNode;
  actions: ReactNode;
  missingAt?: number;
}) {
  const heights = [52, 78, 40, 66, 90, 0, 58, 72, 44];
  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-5 sm:px-8 h-16 flex items-center border-b border-border">
        <Link href="/" aria-label="AetherAuth home">
          <Wordmark />
        </Link>
      </header>
      <div className="flex-1 flex items-center">
        <div className="keyed w-full max-w-3xl mx-auto px-5 sm:px-8 py-16">
          <div className="tape" style={{ ["--tape-h" as string]: "88px", maxWidth: 360 }} aria-hidden="true">
            {heights.map((h, i) => (
              <div key={i} className="tape-col is-new" style={{ animationDelay: `${i * 40}ms` }}>
                {i === missingAt ? (
                  <span className="tape-hold is-missing" style={{ height: "40%" }} />
                ) : (
                  <>
                    <span className="tape-gap" style={{ height: `${Math.max(8, h / 3)}%` }} />
                    <span className="tape-hold" style={{ height: `${h}%` }} />
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="mt-8 font-mono text-sm text-muted">{code}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl font-semibold tracking-tight">{title}</h1>
          {children && <div className="mt-4 text-muted leading-relaxed max-w-lg">{children}</div>}
          <div className="mt-8 flex flex-col sm:flex-row gap-3">{actions}</div>
        </div>
      </div>
    </div>
  );
}

export const primaryAction =
  "keycap inline-flex items-center justify-center bg-fg text-black hover:bg-white font-semibold px-6 h-12 rounded-md transition-colors";
export const secondaryAction =
  "inline-flex items-center justify-center border border-slate-700 hover:border-fg font-semibold px-6 h-12 rounded-md transition-colors";
