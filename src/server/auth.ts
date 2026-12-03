import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "@/env";
import { sendEmail } from "@/lib/email";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: 60 * 30, // link reset berlaku 30 menit
    revokeSessionsOnPasswordReset: true, // semua sesi lama dicabut setelah reset
    sendResetPassword: async ({ user, url }) => {
      // Tidak di-await, alasannya sama dengan email verifikasi (timing attack).
      void sendEmail({
        to: user.email,
        subject: "Reset password - FeedbackHub",
        html: `
          <p>Kami menerima permintaan untuk mereset password akun kamu.</p>
          <p><a href="${url}">Reset password</a></p>
          <p>Link ini berlaku 30 menit. Kalau kamu tidak memintanya, abaikan email ini.</p>
        `,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail({
        to: user.email,
        subject: "Verifikasi email kamu - FeedbackHub",
        html: `
          <p>Halo, klik tombol di bawah untuk memverifikasi email kamu.</p>
          <p><a href="${url}">Verifikasi email</a></p>
          <p>Kalau kamu tidak mendaftar, abaikan email ini.</p>
        `,
      });
    },
  },

  // nextCookies harus jadi plugin TERAKHIR
  plugins: [nextCookies()],
});
