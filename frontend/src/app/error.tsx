"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusScreen, primaryAction, secondaryAction } from "@/components/StatusScreen";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <StatusScreen
      code="Error"
      title="Something broke on our side"
      missingAt={3}
      actions={
        <>
          <button type="button" onClick={() => reset()} className={primaryAction}>
            Try again
          </button>
          <Link href="/" className={secondaryAction}>
            Back to the start
          </Link>
        </>
      }
    >
      <p>The page failed to render. Trying again often works. Your account has not been changed.</p>
      {error.digest && <p className="mt-3 font-mono text-sm">Reference {error.digest}</p>}
    </StatusScreen>
  );
}
