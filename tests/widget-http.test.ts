import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";
import { OPTIONS, POST } from "@/app/api/widget/[key]/feedback/route";
import { GET } from "@/app/embed/[key]/route";
import { db } from "@/db";
import { feedbackPosts, rateLimits } from "@/db/schema";
import { getPost, listPosts } from "@/server/feedback";
import {
  getWidgetSettings,
  setAllowedOrigins,
  setWidgetEnabled,
} from "@/server/widget";
import { getAppOrigin, getClientIp, hashIp } from "@/server/widget-http";
import { createFactory } from "./helpers/factory";
import type { TestUser, TestWorkspace } from "./helpers/factory";

const f = createFactory();

const ALLOWED = "https://customer.com";

function randomIp() {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `${n()}.${n()}.${n()}.${n()}`;
}

function routeCtx(key: string) {
  return { params: Promise.resolve({ key }) };
}

describe("widget HTTP", () => {
  let alice: TestUser;
  let bob: TestUser;
  let wsA: TestWorkspace;
  let wsB: TestWorkspace;
  let wsXss: TestWorkspace;
  let wsNoOrigins: TestWorkspace;
  let key: string;
  let appOrigin: string;

  const ownerOf = (ws: TestWorkspace, user: TestUser) =>
    f.ctxOf(ws, user.id, "owner");
  const ownerA = () => ownerOf(wsA, alice);
  const ownerB = () => ownerOf(wsB, bob);

  function submit(
    body: unknown,
    headers: Record<string, string> = {},
    targetKey = key
  ) {
    return POST(
      new Request(`http://test/api/widget/${targetKey}/feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: ALLOWED,
          "x-forwarded-for": randomIp(),
          ...headers,
        },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      routeCtx(targetKey)
    );
  }

  async function titlesInA() {
    const rows = await listPosts(ownerA(), { sort: "new", limit: 50 });
    return rows.map((r) => r.title);
  }

  async function keyOf(ws: TestWorkspace, user: TestUser) {
    return (await getWidgetSettings(ownerOf(ws, user))).publicKey!;
  }

  beforeAll(async () => {
    appOrigin = getAppOrigin();

    alice = await f.makeUser("alice");
    bob = await f.makeUser("bob");

    wsA = await f.makeWorkspace(alice.id, "Workspace A");
    wsB = await f.makeWorkspace(bob.id, "Workspace B");
    wsXss = await f.makeWorkspace(alice.id, "<img src=x onerror=alert(1)>");
    wsNoOrigins = await f.makeWorkspace(alice.id, "No Origins");

    for (const ws of [wsA, wsXss, wsNoOrigins]) {
      await setWidgetEnabled(ownerOf(ws, alice), true);
    }
    await setAllowedOrigins(ownerA(), [ALLOWED]);
    await setAllowedOrigins(ownerOf(wsXss, alice), [ALLOWED]);

    key = await keyOf(wsA, alice);
  });

  afterAll(async () => {
    // Baris rate_limits tidak punya foreign key, jadi dihapus manual
    for (const ws of [wsA, wsB, wsXss, wsNoOrigins]) {
      await db.delete(rateLimits).where(like(rateLimits.key, `widget:%${ws.id}%`));
    }
    await f.cleanup();
  });

  // ---------- Helper ----------

  it("hashIp deterministik dan tidak mengandung IP asli", () => {
    const hash = hashIp("1.2.3.4");
    expect(hash).toHaveLength(32);
    expect(hash).not.toContain("1.2.3.4");
    expect(hashIp("1.2.3.4")).toBe(hash);
    expect(hashIp("1.2.3.5")).not.toBe(hash);
  });

  it("getClientIp mengambil IP pertama dari X-Forwarded-For, lalu X-Real-IP, lalu 'unknown'", () => {
    const withXff = new Request("http://test", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    const withReal = new Request("http://test", {
      headers: { "x-real-ip": "9.9.9.9" },
    });
    expect(getClientIp(withXff)).toBe("1.2.3.4");
    expect(getClientIp(withReal)).toBe("9.9.9.9");
    expect(getClientIp(new Request("http://test"))).toBe("unknown");
  });

  // ---------- POST: akses ----------

  it("origin terdaftar: berhasil (201), ada header CORS, dan post tersimpan sebagai Open dari widget", async () => {
    const title = `Widget ok ${randomUUID().slice(0, 8)}`;
    const res = await submit({ title, body: "details" });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("access-control-allow-origin")).toBe(ALLOWED);
    expect(res.headers.get("vary")).toContain("Origin");
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();

    const rows = await listPosts(ownerA(), { sort: "new", limit: 50 });
    const post = rows.find((r) => r.title === title);
    expect(post?.status).toBe("open");
    expect(post?.authorName).toBe("Anonymous");
  });

  it("origin aplikasi sendiri juga boleh (kasus iframe)", async () => {
    const res = await submit(
      { title: `Widget app origin ${randomUUID().slice(0, 8)}` },
      { Origin: appOrigin }
    );
    expect(res.status).toBe(201);
  });

  it("origin yang tidak terdaftar ditolak (403), tanpa header CORS, dan tidak ada post yang dibuat", async () => {
    const title = `Widget evil ${randomUUID().slice(0, 8)}`;
    const res = await submit({ title }, { Origin: "https://evil.com" });

    expect(res.status).toBe(403);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(await titlesInA()).not.toContain(title);
  });

  it("tanpa Origin atau dengan Origin 'null' ditolak", async () => {
    const title = `Widget no origin ${randomUUID().slice(0, 8)}`;

    const noOrigin = await POST(
      new Request(`http://test/api/widget/${key}/feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": randomIp(),
        },
        body: JSON.stringify({ title }),
      }),
      routeCtx(key)
    );
    const nullOrigin = await submit({ title }, { Origin: "null" });

    expect(noOrigin.status).toBe(403);
    expect(nullOrigin.status).toBe(403);
    expect(await titlesInA()).not.toContain(title);
  });

  it("key tidak dikenal, formatnya salah, atau widget dimatikan: 404", async () => {
    const unknown = await submit({ title: "x y z" }, {}, "fh_pk_" + "B".repeat(24));
    const malformed = await submit({ title: "x y z" }, {}, "abc");
    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(404);

    await setWidgetEnabled(ownerA(), false);
    const disabled = await submit({ title: "Disabled widget" });
    expect(disabled.status).toBe(404);

    await setWidgetEnabled(ownerA(), true);
    const again = await submit({ title: `Widget back ${randomUUID().slice(0, 8)}` });
    expect(again.status).toBe(201);
  });

  // ---------- POST: validasi dan keamanan input ----------

  it("Content-Type selain JSON ditolak (415)", async () => {
    const res = await submit("title=hello", {
      "Content-Type": "text/plain",
    });
    expect(res.status).toBe(415);
  });

  it("JSON rusak, bukan objek, atau terlalu besar ditolak", async () => {
    expect((await submit("{not json")).status).toBe(400);
    expect((await submit("[]")).status).toBe(400);
    expect((await submit("null")).status).toBe(400);

    const huge = await submit({ title: "Huge", body: "x".repeat(20_000) });
    expect(huge.status).toBe(413);
  });

  it("validasi gagal mengembalikan 400 dengan pesan yang jelas", async () => {
    const res = await submit({ title: "ab" });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("at least 3");
  });

  it("honeypot terisi: pura-pura sukses tapi tidak menyimpan apa pun", async () => {
    const title = `Widget bot ${randomUUID().slice(0, 8)}`;
    const res = await submit({ title, website: "http://spam.example" });

    expect(res.status).toBe(201);
    expect(await titlesInA()).not.toContain(title);
  });

  it("mass assignment: field berbahaya dari klien diabaikan", async () => {
    const title = `Widget mass ${randomUUID().slice(0, 8)}`;
    const res = await submit({
      title,
      status: "completed",
      workspaceId: wsB.id,
      source: "app",
      voteCount: 999,
      hiddenFromRoadmap: false,
      authorId: alice.id,
    });
    expect(res.status).toBe(201);

    const rows = await listPosts(ownerA(), { sort: "new", limit: 50 });
    const created = rows.find((r) => r.title === title);
    expect(created).toBeDefined();

    const post = await getPost(ownerA(), created!.id);
    expect(post.status).toBe("open");
    expect(post.voteCount).toBe(0);
    expect(post.authorId).toBeNull();

    const [raw] = await db
      .select({ source: feedbackPosts.source, workspaceId: feedbackPosts.workspaceId })
      .from(feedbackPosts)
      .where(eq(feedbackPosts.id, created!.id));
    expect(raw.source).toBe("widget");
    expect(raw.workspaceId).toBe(wsA.id);

    const idsB = (await listPosts(ownerB(), { limit: 50 })).map((r) => r.title);
    expect(idsB).not.toContain(title);
  });

  // ---------- Rate limit ----------

  it("rate limit per IP: lewat batas dapat 429 dengan Retry-After, IP lain tetap bisa", async () => {
    const ip = randomIp();
    const tag = randomUUID().slice(0, 8);

    for (let i = 1; i <= 5; i++) {
      const ok = await submit(
        { title: `Widget rate ${tag} ${i}` },
        { "x-forwarded-for": ip }
      );
      expect(ok.status).toBe(201);
    }

    const blocked = await submit(
      { title: `Widget rate ${tag} 6` },
      { "x-forwarded-for": ip }
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(blocked.headers.get("access-control-allow-origin")).toBe(ALLOWED);
    expect(await titlesInA()).not.toContain(`Widget rate ${tag} 6`);

    const otherIp = await submit(
      { title: `Widget rate ${tag} other` },
      { "x-forwarded-for": randomIp() }
    );
    expect(otherIp.status).toBe(201);
  });

  // ---------- OPTIONS (preflight) ----------

  it("preflight dari origin terdaftar: 204 dengan header CORS yang tepat", async () => {
    const res = await OPTIONS(
      new Request(`http://test/api/widget/${key}/feedback`, {
        method: "OPTIONS",
        headers: {
          Origin: ALLOWED,
          "Access-Control-Request-Method": "POST",
        },
      }),
      routeCtx(key)
    );

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(ALLOWED);
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
    expect(res.headers.get("access-control-allow-headers")).toContain(
      "Content-Type"
    );
  });

  it("preflight dari origin lain atau key salah: 403 tanpa header CORS", async () => {
    const evil = await OPTIONS(
      new Request(`http://test/api/widget/${key}/feedback`, {
        method: "OPTIONS",
        headers: { Origin: "https://evil.com" },
      }),
      routeCtx(key)
    );
    const unknownKey = "fh_pk_" + "C".repeat(24);
    const wrongKey = await OPTIONS(
      new Request(`http://test/api/widget/${unknownKey}/feedback`, {
        method: "OPTIONS",
        headers: { Origin: ALLOWED },
      }),
      routeCtx(unknownKey)
    );

    expect(evil.status).toBe(403);
    expect(evil.headers.get("access-control-allow-origin")).toBeNull();
    expect(wrongKey.status).toBe(403);
    expect(wrongKey.headers.get("access-control-allow-origin")).toBeNull();
  });

  // ---------- Halaman embed ----------

  it("embed: HTML dengan CSP ketat, frame-ancestors sesuai daftar, dan nonce dipakai di style dan script", async () => {
    const res = await GET(new Request(`http://test/embed/${key}`), routeCtx(key));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");

    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain(`frame-ancestors 'self' ${ALLOWED}`);

    const nonce = csp.match(/script-src 'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();

    const html = await res.text();
    expect(html.match(new RegExp(`nonce="${nonce}"`, "g"))).toHaveLength(2);
    expect(html).toContain(`var KEY = "${key}";`);
  });

  it("embed: nonce berbeda di setiap request", async () => {
    const a = await GET(new Request(`http://test/embed/${key}`), routeCtx(key));
    const b = await GET(new Request(`http://test/embed/${key}`), routeCtx(key));

    const nonceOf = (r: Response) =>
      r.headers.get("content-security-policy")?.match(/script-src 'nonce-([^']+)'/)?.[1];

    expect(nonceOf(a)).not.toBe(nonceOf(b));
  });

  it("embed: tanpa daftar origin, hanya aplikasi sendiri yang boleh meng-embed; widget mati menjadi 404", async () => {
    const k = await keyOf(wsNoOrigins, alice);

    const res = await GET(new Request(`http://test/embed/${k}`), routeCtx(k));
    expect(res.status).toBe(200);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toMatch(/frame-ancestors 'self'(;|$)/);
    expect(csp).not.toContain("customer.com");

    await setWidgetEnabled(ownerOf(wsNoOrigins, alice), false);
    const off = await GET(new Request(`http://test/embed/${k}`), routeCtx(k));
    expect(off.status).toBe(404);
    expect(off.headers.get("content-security-policy")).toBeNull();
  });

  it("embed: nama workspace di-escape, tidak bisa menyisipkan HTML", async () => {
    const k = await keyOf(wsXss, alice);

    const res = await GET(new Request(`http://test/embed/${k}`), routeCtx(k));
    const html = await res.text();

    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });

  it("embed: key tidak dikenal dijawab 404", async () => {
    const k = "fh_pk_" + "D".repeat(24);
    const res = await GET(new Request(`http://test/embed/${k}`), routeCtx(k));
    expect(res.status).toBe(404);
  });
});