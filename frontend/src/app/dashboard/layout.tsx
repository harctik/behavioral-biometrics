"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/Mark";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { usePageExit } from "@/lib/use-page-exit";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Your rhythm" },
  { href: "/dashboard/settings", label: "Account" },
];

/**
 * The gate is the middleware: this layout only renders for a session the
 * server has verified, so it never looks at cookies itself.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { go, leaving } = usePageExit();
  const [username, setUsername] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((u) => live && setUsername(u?.username ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      go("/login");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border">
        <div className="mx-auto max-w-4xl px-5 sm:px-8 py-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          <Link href="/" aria-label="AetherAuth home">
            <Wordmark />
          </Link>
          <nav aria-label="Account" className="flex gap-1 -ml-3 sm:ml-0">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className={cn(
                  "h-11 px-3 inline-flex items-center rounded-md text-sm transition-colors",
                  pathname === item.href ? "text-fg bg-surface-2 font-medium" : "text-muted hover:text-fg"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            {username && <span className="text-muted truncate max-w-[10rem]">{username}</span>}
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="h-11 px-3 rounded-md border border-slate-700 text-fg hover:border-fg transition-colors disabled:opacity-50"
            >
              {signingOut ? "Signing out" : "Sign out"}
            </button>
          </div>
        </div>
      </header>
      <div className={cn("flex-1", leaving && "page-out")}>
        <ErrorBoundary fallbackTitle="This page failed to load">{children}</ErrorBoundary>
      </div>
    </div>
  );
}
