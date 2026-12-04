import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/env";

// Batas per IP (disamarkan dengan hash) dan per workspace
export const IP_LIMIT = { limit: 5, windowMs: 10 * 60 * 1000 };
export const WORKSPACE_LIMIT = { limit: 200, windowMs: 60 * 60 * 1000 };

export const MAX_BODY_BYTES = 16 * 1024;

export function getAppOrigin() {
  return new URL(env.BETTER_AUTH_URL).origin;
}

// Catatan: X-Forwarded-For hanya bisa dipercaya kalau aplikasi berjalan di belakang
// proxy tepercaya yang menimpa header ini (Vercel melakukannya). Kalau aplikasi dibuka
// langsung ke internet, klien bisa memalsukannya untuk menghindari rate limit.
export function getClientIp(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip") || "unknown";
}

// IP asli tidak disimpan. Yang masuk database hanya hash (HMAC) yang dipotong.
export function hashIp(ip: string) {
  return createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(ip)
    .digest("hex")
    .slice(0, 32);
}

// Hanya mengembalikan SATU origin spesifik (bukan "*"), dan tanpa
// Access-Control-Allow-Credentials: cookie tidak pernah ikut, jadi
// konfigurasi yang salah pun tidak bisa membuka akses berbasis sesi login.
export function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}