"use client";

import { FormEvent, Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";

function problemWith(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[@$!%*?&]/.test(password)) {
    return "Include a lowercase letter, an uppercase letter, a digit and one of @ $ ! % * ? &.";
  }
  return null;
}

function ResetForm() {
  const params = useSearchParams();
  const token = useMemo(() => params.get("token") || "", [params]);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = problemWith(password) ?? (password !== again ? "The two passwords do not match." : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiClient("/v1/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token, new_password: password }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The password could not be changed.");
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <div className="space-y-6">
        <AuthInlineMessage tone="error">This link is missing its token. Ask for a new reset email.</AuthInlineMessage>
        <Link href="/forgot-password" className="type-link block text-center text-fg">
          Ask for a new link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-6">
        <AuthInlineMessage tone="success">Your password is changed.</AuthInlineMessage>
        <Link
          href="/login"
          className="keycap w-full bg-fg hover:bg-white text-black font-semibold h-11 rounded-md flex items-center justify-center"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {error && <AuthInlineMessage tone="error">{error}</AuthInlineMessage>}
      <div>
        <label htmlFor="new-password" className="block text-sm font-semibold mb-2">
          New password
        </label>
        <AuthInput
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-describedby="rules"
          required
        />
        <p id="rules" className="mt-2 text-sm text-muted">
          8 or more characters with upper and lower case, a digit and one of @ $ ! % * ? &amp;
        </p>
      </div>
      <div>
        <label htmlFor="confirm-password" className="block text-sm font-semibold mb-2">
          Type it again
        </label>
        <AuthInput
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
          required
        />
      </div>
      <AuthButton type="submit" disabled={busy}>
        {busy ? "Saving..." : "Change password"}
      </AuthButton>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Choose a new password">
      <Suspense fallback={<p className="text-sm text-muted">Loading...</p>}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
