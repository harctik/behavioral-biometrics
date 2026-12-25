"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, AuthInlineMessage, AuthInput } from "@/components/auth/AuthPrimitives";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = identifier.trim();
    if (value.length < 3) {
      setError("Enter your username or the email address on the account.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = value.includes("@") ? { email: value } : { username: value };
      const result = await apiClient<{ message?: string }>("/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setDone(result.message ?? "If that account exists, reset instructions are on their way.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request could not be sent. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthShell title="Check your email" subtitle="The message can take a minute to arrive.">
        <div className="space-y-6">
          <AuthInlineMessage tone="success">{done}</AuthInlineMessage>
          <Link
            href="/login"
            className="keycap w-full bg-fg hover:bg-white text-black font-semibold h-11 rounded-md flex items-center justify-center"
          >
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset your password" subtitle="Enter your username or email and we will send reset instructions.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <AuthInlineMessage tone="error">{error}</AuthInlineMessage>}
        <div>
          <label htmlFor="identifier" className="block text-sm font-semibold mb-2">
            Username or email
          </label>
          <AuthInput
            id="identifier"
            name="identifier"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
        </div>
        <AuthButton type="submit" disabled={busy}>
          {busy ? "Sending..." : "Send reset instructions"}
        </AuthButton>
        <p className="text-center text-sm text-muted">
          <Link href="/login" className="type-link text-fg">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
