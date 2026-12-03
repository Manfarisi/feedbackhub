import "server-only";
import { lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

export type RateLimitOptions = {
  limit: number; // maksimal hit per jendela
  windowMs: number; // panjang jendela (ms)
};

// Fixed-window counter. Satu perintah SQL atomik (INSERT ... ON CONFLICT DO UPDATE),
// jadi 100 request bersamaan tetap dihitung benar. Tidak butuh Redis.
// `now` bisa disuntikkan supaya tes deterministik.
export async function hitRateLimit(
  key: string,
  opts: RateLimitOptions,
  now: Date = new Date()
) {
  const windowStartMs =
    Math.floor(now.getTime() / opts.windowMs) * opts.windowMs;

  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart: new Date(windowStartMs), count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });

  // Pembersihan kecil-kecilan (1% dari request). Nanti diganti background job (Fase 7).
  if (Math.random() < 0.01) {
    void purgeExpiredRateLimits(
      new Date(now.getTime() - 24 * 60 * 60 * 1000)
    ).catch(() => {});
  }

  return {
    allowed: row.count <= opts.limit,
    count: row.count,
    remaining: Math.max(0, opts.limit - row.count),
    retryAfterSec: Math.max(
      1,
      Math.ceil((windowStartMs + opts.windowMs - now.getTime()) / 1000)
    ),
  };
}

export async function purgeExpiredRateLimits(olderThan: Date) {
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, olderThan));
}