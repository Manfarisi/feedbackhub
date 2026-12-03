"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";

const resetSchema = z
  .object({
    password: z.string().min(8, "Password minimal 8 karakter").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm"],
  });

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const linkError = searchParams.get("error");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!token || linkError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-3 p-6">
        <h1 className="text-2xl font-semibold">Link tidak valid</h1>
        <p className="text-sm text-neutral-600">
          Link reset password ini tidak valid atau sudah kedaluwarsa.
        </p>
        <Link href="/forgot-password" className="text-sm underline">
          Minta link baru
        </Link>
      </main>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const form = new FormData(e.currentTarget);
    const parsed = resetSchema.safeParse({
      password: form.get("password"),
      confirm: form.get("confirm"),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);
    const { error } = await authClient.resetPassword({
      newPassword: parsed.data.password,
      token: token!,
    });
    setLoading(false);

    if (error) {
      setError("Link tidak valid atau sudah kedaluwarsa. Minta link baru.");
      return;
    }

    router.push("/login");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Buat password baru</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          name="password"
          type="password"
          placeholder="Password baru (min. 8 karakter)"
          autoComplete="new-password"
          className="rounded border p-2"
        />
        <input
          name="confirm"
          type="password"
          placeholder="Ulangi password baru"
          autoComplete="new-password"
          className="rounded border p-2"
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="rounded bg-black p-2 text-white disabled:opacity-50"
        >
          {loading ? "Memproses..." : "Simpan password"}
        </button>
      </form>
    </main>
  );
}