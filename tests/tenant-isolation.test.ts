import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { user, workspaces } from "@/db/schema";

// requireWorkspace memanggil requireUser (butuh sesi login asli).
// Di tes, kita ganti dengan fungsi palsu supaya bisa "login" sebagai siapa saja.
const mocks = vi.hoisted(() => ({ requireUser: vi.fn() }));
vi.mock("@/server/session", () => ({ requireUser: mocks.requireUser }));

import {
  createWorkspace,
  findMembership,
  listUserWorkspaces,
} from "@/server/workspaces";
import { requireWorkspace } from "@/server/tenant";

const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];

async function makeUser(label: string) {
  const id = randomUUID();
  await db.insert(user).values({
    id,
    name: `Test ${label}`,
    email: `${label}-${id}@test.local`,
    emailVerified: true,
  });
  createdUserIds.push(id);
  return id;
}

async function makeWorkspace(userId: string, name: string) {
  const ws = await createWorkspace(userId, name);
  createdWorkspaceIds.push(ws.id);
  return ws;
}

describe("isolasi tenant", () => {
  let aliceId: string;
  let bobId: string;
  let aliceWs: Awaited<ReturnType<typeof makeWorkspace>>;
  let bobWs: Awaited<ReturnType<typeof makeWorkspace>>;

  beforeAll(async () => {
    aliceId = await makeUser("alice");
    bobId = await makeUser("bob");
    aliceWs = await makeWorkspace(aliceId, "Alice Corp");
    bobWs = await makeWorkspace(bobId, "Bob Inc");
  });

  afterAll(async () => {
    // Hapus workspace dulu (membership ikut terhapus lewat cascade), baru user
    if (createdWorkspaceIds.length > 0) {
      await db
        .delete(workspaces)
        .where(inArray(workspaces.id, createdWorkspaceIds));
    }
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
  });

  it("pembuat workspace otomatis jadi owner", async () => {
    const m = await findMembership(aliceId, aliceWs.slug);
    expect(m).not.toBeNull();
    expect(m?.role).toBe("owner");
    expect(m?.workspaceId).toBe(aliceWs.id);
  });

  it("dua workspace dengan nama sama tetap dapat slug berbeda", async () => {
    const a = await makeWorkspace(aliceId, "Nama Sama");
    const b = await makeWorkspace(bobId, "Nama Sama");
    expect(a.slug).not.toBe(b.slug);
  });

  it("findMembership: user lain TIDAK bisa mengakses workspace orang lain", async () => {
    expect(await findMembership(bobId, aliceWs.slug)).toBeNull();
    expect(await findMembership(aliceId, bobWs.slug)).toBeNull();
  });

  it("findMembership: slug yang tidak ada mengembalikan null", async () => {
    expect(await findMembership(aliceId, "tidak-ada-slug-ini")).toBeNull();
  });

  it("listUserWorkspaces hanya berisi workspace milik user itu", async () => {
    const list = await listUserWorkspaces(bobId);
    const ids = list.map((w) => w.id);
    expect(ids).toContain(bobWs.id);
    expect(ids).not.toContain(aliceWs.id);
  });

  it("requireWorkspace mengembalikan context untuk anggota", async () => {
    mocks.requireUser.mockResolvedValue({ id: aliceId });
    const ctx = await requireWorkspace(aliceWs.slug);
    expect(ctx.workspaceId).toBe(aliceWs.id);
    expect(ctx.userId).toBe(aliceId);
    expect(ctx.role).toBe("owner");
  });

  it("requireWorkspace menolak (notFound) kalau bukan anggota", async () => {
    mocks.requireUser.mockResolvedValue({ id: bobId });
    await expect(requireWorkspace(aliceWs.slug)).rejects.toThrow();
  });

  it("requireWorkspace menolak slug dengan format berbahaya", async () => {
    mocks.requireUser.mockResolvedValue({ id: aliceId });
    await expect(requireWorkspace("../etc/passwd")).rejects.toThrow();
    await expect(requireWorkspace("a'; drop table users;--")).rejects.toThrow();
  });
});