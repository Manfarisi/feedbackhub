"use client";

import { useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email: z.email("Email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter").max(128),
});

export default function RegisterPage() {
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
      callbackURL: "/dashboard",
    });
    setLoading(false);

    if (error) {
      setError(error.message ?? "Gagal mendaftar");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-3 p-6">
        <h1 className="text-2xl font-semibold">Cek email kamu</h1>
        <p className="text-sm text-neutral-600">
          Kami sudah mengirim link verifikasi. Klik link tersebut untuk
          mengaktifkan akun.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Buat akun</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          name="name"
          placeholder="Nama"
          autoComplete="name"
          className="rounded border p-2"
        />
        <input
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          className="rounded border p-2"
        />
        <input
          name="password"
          type="password"
          placeholder="Password (min. 8 karakter)"
          autoComplete="new-password"
          className="rounded border p-2"
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="rounded bg-black p-2 text-white disabled:opacity-50"
        >
          {loading ? "Memproses..." : "Daftar"}
        </button>
      </form>

      <p className="text-sm">
        Sudah punya akun?{" "}
        <Link href="/login" className="underline">
          Masuk
        </Link>
      </p>
    </main>
  );
}