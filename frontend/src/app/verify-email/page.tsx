"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthInlineMessage } from "@/components/auth/AuthPrimitives";
import Link from "next/link";

import { Suspense } from "react";
import { Cadence } from "@/components/motion/Cadence";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [isVerifying, setIsVerifying] = useState(() => Boolean(token));
  const [error, setError] = useState<string | null>(() => (token ? null : "No verification token found."));

  useEffect(() => {
    if (!token) return;

    let isMounted = true;

    async function verify() {
      try {
        const result = await apiClient<{ success: boolean; error?: string }>("/v1/auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ token }),
        });

        if (isMounted) {
          setIsVerifying(false);
          if (!result.success) setError(result.error || "Verification failed.");
        }
      } catch (err: unknown) {
        if (isMounted) {
          setIsVerifying(false);
          const raw = err instanceof Error ? err.message : "Verification failed";
          setError(raw);
        }
      }
    }

    verify();

    return () => {
      isMounted = false;
    };
  }, [token]);

  const toLogin = (
    <Link
      href="/login"
      className="keycap w-full bg-fg hover:bg-white text-black font-semibold h-11 rounded-md flex items-center justify-center"
    >
      Go to sign in
    </Link>
  );

  if (isVerifying) {
    return (
      <AuthShell title="Checking your link">
        <div className="flex items-center gap-4 text-muted" role="status">
          <Cadence loop className="h-8" />
          <p>Verifying your email address.</p>
        </div>
      </AuthShell>
    );
  }

  if (error) {
    return (
      <AuthShell title="This link did not work">
        <div className="space-y-6">
          <AuthInlineMessage tone="error">{error}</AuthInlineMessage>
          {toLogin}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Email verified">
      <div className="space-y-6">
        <AuthInlineMessage tone="success">Your email address is confirmed.</AuthInlineMessage>
        {toLogin}
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthShell title="Checking your link"><div /></AuthShell>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
