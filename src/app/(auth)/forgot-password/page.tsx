"use client";

import { useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthHeading } from "@/features/auth/auth-heading";
import { FormError } from "@/features/auth/form-error";
import { authClient } from "@/lib/auth-client";

const forgotSchema = z.object({
  email: z.email("Enter a valid email address"),
});

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const form = new FormData(e.currentTarget);
    const parsed = forgotSchema.safeParse({ email: form.get("email") });

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);
    const { error } = await authClient.requestPasswordReset({
      email: parsed.data.email,
      redirectTo: "/reset-password",
    });
    setLoading(false);

    if (error) {
      setError("Something went wrong. Please try again in a moment.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <>
        <AuthHeading
          title="Check your email"
          description="If an account exists for that email, we've sent a link to reset your password."
        />
        <Link
          href="/login"
          className="text-sm font-medium underline underline-offset-4 hover:text-brand-pink"
        >
          Back to log in
        </Link>
      </>
    );
  }

  return (
    <>
      <AuthHeading
        title="Forgot your password?"
        description="Enter your email and we'll send you a reset link."
      />

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" />
        </div>

        <FormError message={error} />

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </Button>
      </form>

      <Link
        href="/login"
        className="text-sm text-muted-foreground underline underline-offset-4 hover:text-brand-pink"
      >
        Back to log in
      </Link>
    </>
  );
}