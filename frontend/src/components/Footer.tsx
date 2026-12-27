import Link from "next/link";
import { Wordmark } from "@/components/Mark";

export function Footer() {
  return (
    <footer className="border-t border-border bg-bg mt-auto w-full shrink-0">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <Wordmark />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm text-muted">
            <Link href="/demo" className="type-link hover:text-fg inline-flex items-center min-h-11">Live demo</Link>
            <Link href="/privacy" className="type-link hover:text-fg inline-flex items-center min-h-11">Privacy</Link>
          </nav>
        </div>
        <p className="mt-8 text-sm text-muted">
          &copy; {new Date().getFullYear()} AetherAuth. A demonstration project.
        </p>
      </div>
    </footer>
  );
}
