"use client";

import { useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";

const forgotSchema = z.object({
  email: z.email("Email tidak valid"),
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
      setError("Terjadi kesalahan. Coba lagi sebentar.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-3 p-6">
        <h1 className="text-2xl font-semibold">Cek email kamu</h1>
        <p className="text-sm text-neutral-600">
          Kalau email tersebut terdaftar, kami sudah mengirim link untuk mereset
          password.
        </p>
        <Link href="/login" className="text-sm underline">
          Kembali ke halaman masuk
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Lupa password</h1>
      <p className="text-sm text-neutral-600">
        Masukkan email akun kamu, nanti kami kirim link untuk reset password.
      </p>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          className="rounded border p-2"
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="rounded bg-black p-2 text-white disabled:opacity-50"
        >
          {loading ? "Memproses..." : "Kirim link reset"}
        </button>
      </form>

      <Link href="/login" className="text-sm underline">
        Kembali ke halaman masuk
      </Link>
    </main>
  );
}
