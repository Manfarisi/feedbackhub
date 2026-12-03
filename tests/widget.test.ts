import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/server/error";
import { getPost, listPosts } from "@/server/feedback";
import {
  WIDGET_KEY_PATTERN,
  getWidgetByKey,
  getWidgetSettings,
  rotateWidgetKey,
  setAllowedOrigins,
  setWidgetEnabled,
  submitWidgetFeedback,
} from "@/server/widget";
import { createFactory } from "./helpers/factory";
import type { TestUser, TestWorkspace } from "./helpers/factory";

const f = createFactory();

describe("widget", () => {
  let alice: TestUser; // owner wsA
  let carol: TestUser; // admin wsA
  let dave: TestUser; // member wsA
  let bob: TestUser; // owner wsB
  let wsA: TestWorkspace;
  let wsB: TestWorkspace;

  const owner = () => f.ctxOf(wsA, alice.id, "owner");
  const admin = () => f.ctxOf(wsA, carol.id, "admin");
  const member = () => f.ctxOf(wsA, dave.id, "member");
  const ownerB = () => f.ctxOf(wsB, bob.id, "owner");

  async function keyOf(ctx: ReturnType<typeof owner>) {
    const settings = await getWidgetSettings(ctx);
    return settings.publicKey!;
  }

  beforeAll(async () => {
    alice = await f.makeUser("alice");
    carol = await f.makeUser("carol");
    dave = await f.makeUser("dave");
    bob = await f.makeUser("bob");

    wsA = await f.makeWorkspace(alice.id, "Workspace A");
    wsB = await f.makeWorkspace(bob.id, "Workspace B");

    await f.addMember(wsA, carol.id, "admin");
    await f.addMember(wsA, dave.id, "member");
  });

  afterAll(async () => {
    await f.cleanup();
  });

  // ---------- Pengaturan ----------

  it("widget mati secara default dan belum punya key", async () => {
    const settings = await getWidgetSettings(owner());
    expect(settings.enabled).toBe(false);
    expect(settings.publicKey).toBeNull();
    expect(settings.allowedOrigins).toEqual([]);
  });

  it("member tidak boleh mengakses atau mengubah pengaturan widget", async () => {
    await expect(getWidgetSettings(member())).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(setWidgetEnabled(member(), true)).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(rotateWidgetKey(member())).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(
      setAllowedOrigins(member(), ["https://example.com"])
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("mengaktifkan widget membuat key sekali, mematikan membuat key tidak berlaku, mengaktifkan lagi memakai key yang sama", async () => {
    await setWidgetEnabled(admin(), true);
    const key = await keyOf(owner());
    expect(key).toMatch(WIDGET_KEY_PATTERN);

    const widget = await getWidgetByKey(key);
    expect(widget).toEqual({
      id: wsA.id,
      name: wsA.name,
      slug: wsA.slug,
      allowedOrigins: [],
    });

    await setWidgetEnabled(owner(), false);
    expect(await getWidgetByKey(key)).toBeNull();

    await setWidgetEnabled(owner(), true);
    expect(await keyOf(owner())).toBe(key);
    expect(await getWidgetByKey(key)).not.toBeNull();
  });

  it("rotate membuat key baru dan key lama langsung tidak berlaku", async () => {
    const oldKey = await keyOf(owner());
    const { publicKey: newKey } = await rotateWidgetKey(owner());

    expect(newKey).toMatch(WIDGET_KEY_PATTERN);
    expect(newKey).not.toBe(oldKey);
    expect(await getWidgetByKey(oldKey)).toBeNull();
    expect(await getWidgetByKey(newKey)).not.toBeNull();
  });

  it("key yang formatnya aneh atau tidak ada dijawab null", async () => {
    expect(await getWidgetByKey("abc")).toBeNull();
    expect(await getWidgetByKey("")).toBeNull();
    expect(await getWidgetByKey("'; drop table workspaces; --")).toBeNull();
    expect(await getWidgetByKey("fh_pk_" + "A".repeat(24))).toBeNull();
  });

  // ---------- Allowed origins ----------

  it("origin disimpan dalam bentuk normal tanpa duplikat", async () => {
    const res = await setAllowedOrigins(admin(), [
      "https://Example.com/",
      "http://localhost:3000",
      "https://example.com",
    ]);

    expect(res.origins).toEqual([
      "https://example.com",
      "http://localhost:3000",
    ]);
    expect((await getWidgetSettings(owner())).allowedOrigins).toEqual(
      res.origins
    );

    const key = await keyOf(owner());
    expect((await getWidgetByKey(key))?.allowedOrigins).toEqual(res.origins);
  });

  it("origin yang tidak valid ditolak dan data lama tidak berubah", async () => {
    const before = (await getWidgetSettings(owner())).allowedOrigins;

    for (const bad of [
      "https://example.com/path",
      "http://example.com",
      "ftp://example.com",
      "https://*.example.com",
      "https://user:pw@example.com",
      "not a url",
    ]) {
      await expect(setAllowedOrigins(owner(), [bad])).rejects.toThrow(
        "Invalid origin"
      );
    }

    expect((await getWidgetSettings(owner())).allowedOrigins).toEqual(before);
  });

  it("maksimal 10 origin", async () => {
    const many = Array.from({ length: 11 }, (_, i) => `https://site${i}.com`);
    await expect(setAllowedOrigins(owner(), many)).rejects.toThrow(
      "At most 10"
    );
  });

  // ---------- Submit dari pengunjung ----------

  it("submit membuat post Open di workspace yang benar, tanpa penulis, dengan nama default 'Anonymous'", async () => {
    const widget = (await getWidgetByKey(await keyOf(owner())))!;

    const { id } = await submitWidgetFeedback(widget, {
      title: "Please add dark mode",
      body: "It hurts my eyes at night",
      name: "",
      email: "",
    });

    const post = await getPost(owner(), id);
    expect(post.status).toBe("open");
    expect(post.authorId).toBeNull();
    expect(post.authorName).toBe("Anonymous");
    expect(post.voteCount).toBe(0);
    expect(post.title).toBe("Please add dark mode");
  });

  it("nama yang diisi pengunjung dipakai sebagai nama penulis", async () => {
    const widget = (await getWidgetByKey(await keyOf(owner())))!;

    const { id } = await submitWidgetFeedback(widget, {
      title: "Export to CSV",
      name: "Jane Doe",
      email: "jane@example.com",
    });

    expect((await getPost(owner(), id)).authorName).toBe("Jane Doe");
  });

  it("lintas tenant: post dari widget workspace A tidak terlihat di workspace B", async () => {
    const widget = (await getWidgetByKey(await keyOf(owner())))!;
    const { id } = await submitWidgetFeedback(widget, {
      title: "Only for workspace A",
    });

    const idsA = (await listPosts(owner(), { limit: 50 })).map((p) => p.id);
    const idsB = (await listPosts(ownerB(), { limit: 50 })).map((p) => p.id);

    expect(idsA).toContain(id);
    expect(idsB).not.toContain(id);
    await expect(getPost(ownerB(), id)).rejects.toThrow("Post not found");
  });

  it("validasi: judul pendek, email salah, dan nama kepanjangan ditolak", async () => {
    const widget = (await getWidgetByKey(await keyOf(owner())))!;

    await expect(
      submitWidgetFeedback(widget, { title: "ab" })
    ).rejects.toThrow("at least 3");
    await expect(
      submitWidgetFeedback(widget, { title: "Valid title", email: "bukan-email" })
    ).rejects.toThrow("valid email");
    await expect(
      submitWidgetFeedback(widget, {
        title: "Valid title",
        name: "x".repeat(81),
      })
    ).rejects.toThrow("at most 80");
    await expect(
      submitWidgetFeedback(widget, {
        title: "Valid title",
        body: "x".repeat(5001),
      })
    ).rejects.toThrow("at most 5000");
  });
});