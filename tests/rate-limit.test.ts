import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { like } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { hitRateLimit } from "@/server/rate-limit";

const opts = { limit: 3, windowMs: 60_000 };

describe("rate limiter", () => {
  afterAll(async () => {
    await db.delete(rateLimits).where(like(rateLimits.key, "test:%"));
  });

  it("mengizinkan sampai batas, lalu menolak", async () => {
    const key = `test:${randomUUID()}`;
    const now = new Date("2030-01-01T00:00:30Z");

    for (let i = 1; i <= 3; i++) {
      const res = await hitRateLimit(key, opts, now);
      expect(res.allowed).toBe(true);
      expect(res.count).toBe(i);
    }

    const blocked = await hitRateLimit(key, opts, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    // jendela 00:00:00 sampai 00:01:00, sekarang 00:00:30 -> sisa 30 detik
    expect(blocked.retryAfterSec).toBe(30);
  });

  it("key yang berbeda tidak saling memengaruhi", async () => {
    const keyA = `test:${randomUUID()}`;
    const keyB = `test:${randomUUID()}`;
    const now = new Date("2030-01-01T00:00:30Z");

    for (let i = 0; i < 4; i++) await hitRateLimit(keyA, opts, now);

    const res = await hitRateLimit(keyB, opts, now);
    expect(res.allowed).toBe(true);
    expect(res.count).toBe(1);
  });

  it("hitungan di-reset saat jendela waktu berganti", async () => {
    const key = `test:${randomUUID()}`;

    for (let i = 0; i < 4; i++) {
      await hitRateLimit(key, opts, new Date("2030-01-01T00:00:30Z"));
    }
    const blocked = await hitRateLimit(
      key,
      opts,
      new Date("2030-01-01T00:00:40Z")
    );
    expect(blocked.allowed).toBe(false);

    const nextWindow = await hitRateLimit(
      key,
      opts,
      new Date("2030-01-01T00:01:05Z")
    );
    expect(nextWindow.allowed).toBe(true);
    expect(nextWindow.count).toBe(1);
  });

  it("request bersamaan tetap dihitung akurat (tepat 5 dari 10 yang lolos)", async () => {
    const key = `test:${randomUUID()}`;
    const now = new Date("2030-01-01T00:00:30Z");

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        hitRateLimit(key, { limit: 5, windowMs: 60_000 }, now)
      )
    );

    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });
});