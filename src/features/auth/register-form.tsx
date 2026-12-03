"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-redirect";
import { AuthHeading } from "./auth-heading";
import { FormError } from "./form-error";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export function RegisterForm() {
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const suffix =
    next === "/dashboard" ? "" : `?next=${encodeURIComponent(next)}`;

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const form = new FormData(e.currentTarget);
    const parsed = registerSchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);
    const { error } = await authClient.signUp.email({
      ...parsed.data,
      callbackURL: next,
    });
    setLoading(false);

    if (error) {
      setError(error.message ?? "Could not create your account");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthHeading
        title="Check your email"
        description="We sent you a verification link. Click it to activate your account."
      />
    );
  }

  return (
    <>
      <AuthHeading
        title="Create your account"
        description="Start collecting feedback in minutes."
      />

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" autoComplete="name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </div>

        <FormError message={error} />

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={`/login${suffix}`}
          className="font-medium text-foreground underline underline-offset-4 hover:text-brand-pink"
        >
          Log in
        </Link>
      </p>
    </>
  );
}