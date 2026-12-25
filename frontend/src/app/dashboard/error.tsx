"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-4xl px-5 sm:px-8 py-16 keyed" role="alert">
      <h1 className="text-3xl font-semibold tracking-tight">This page could not load</h1>
      <p className="mt-3 text-muted max-w-lg leading-relaxed">
        You are still signed in. Try again, or go back to your rhythm.
      </p>
      {error.digest && <p className="mt-3 font-mono text-sm text-muted">Reference {error.digest}</p>}
      <div className="mt-8 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={reset}
          className="keycap inline-flex items-center justify-center bg-fg text-black hover:bg-white font-semibold px-6 h-12 rounded-md"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center border border-slate-700 hover:border-fg font-semibold px-6 h-12 rounded-md"
        >
          Your rhythm
        </Link>
      </div>
    </div>
  );
}
