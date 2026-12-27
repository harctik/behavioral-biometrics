"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

/** Only same-site paths: no scheme, no protocol-relative links. */
export function safeRedirect(target: string | null | undefined, fallback = "/dashboard"): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.includes("\\")) return fallback;
  return target;
}

/**
 * Navigate after a short exit animation. With reduced motion the page leaves
 * at once.
 */
export function usePageExit() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const go = useCallback(
    (href: string) => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        router.push(href);
        return;
      }
      setLeaving(true);
      window.setTimeout(() => router.push(href), 150);
    },
    [router]
  );

  return { go, leaving };
}
