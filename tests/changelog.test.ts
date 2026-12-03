import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createEntry,
  deleteEntry,
  listEntries,
  setEntryPublished,
  updateEntry,
} from "@/server/changelog";
import { ForbiddenError } from "@/server/error";
import { createFactory } from "./helpers/factory";
import type { TestUser, TestWorkspace } from "./helpers/factory";

const f = createFactory();

describe("changelog", () => {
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

  async function findEntry(id: string) {
    return (await listEntries(admin())).find((e) => e.id === id);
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

  it("member tidak boleh membuat entri; admin boleh, dan entri awal berupa draft", async () => {
    await expect(
      createEntry(member(), { title: "Not allowed", body: "x" })
    ).rejects.toBeInstanceOf(ForbiddenError);

    const { id } = await createEntry(admin(), {
      title: "First update",
      body: "Some details",
    });

    const entry = await findEntry(id);
    expect(entry?.publishedAt).toBeNull();
  });

  it("validasi: judul terlalu pendek atau isi kosong ditolak", async () => {
    await expect(
      createEntry(admin(), { title: "ab", body: "x" })
    ).rejects.toThrow("at least 3");
    await expect(
      createEntry(admin(), { title: "Valid title", body: "   " })
    ).rejects.toThrow("Write something");
  });

  it("member hanya melihat entri yang sudah dipublikasikan, admin melihat draft juga", async () => {
    await createEntry(admin(), { title: "Hidden draft", body: "wip" });
    const published = await createEntry(admin(), {
      title: "Visible update",
      body: "done",
    });
    await setEntryPublished(admin(), published.id, true);

    const memberTitles = (await listEntries(member())).map((e) => e.title);
    expect(memberTitles).toContain("Visible update");
    expect(memberTitles).not.toContain("Hidden draft");

    const adminTitles = (await listEntries(admin())).map((e) => e.title);
    expect(adminTitles).toContain("Visible update");
    expect(adminTitles).toContain("Hidden draft");
  });

  it("publish mengisi publishedAt, publish ulang tidak mengubah tanggal, unpublish mengosongkan", async () => {
    const { id } = await createEntry(admin(), {
      title: "Publish test",
      body: "x",
    });

    await expect(
      setEntryPublished(member(), id, true)
    ).rejects.toBeInstanceOf(ForbiddenError);

    await setEntryPublished(admin(), id, true);
    const first = (await findEntry(id))?.publishedAt;
    expect(first).not.toBeNull();

    await new Promise((resolve) => setTimeout(resolve, 20));
    await setEntryPublished(admin(), id, true);
    const again = (await findEntry(id))?.publishedAt;
    expect(again?.getTime()).toBe(first?.getTime());

    await setEntryPublished(admin(), id, false);
    expect((await findEntry(id))?.publishedAt).toBeNull();
  });

  it("hanya yang berhak boleh mengedit entri", async () => {
    const { id } = await createEntry(admin(), {
      title: "Before edit",
      body: "old",
    });

    await expect(
      updateEntry(member(), id, { title: "Hijack", body: "x" })
    ).rejects.toBeInstanceOf(ForbiddenError);

    await updateEntry(owner(), id, { title: "After edit", body: "new" });
    const entry = await findEntry(id);
    expect(entry?.title).toBe("After edit");
    expect(entry?.body).toBe("new");
  });

  it("hanya yang berhak boleh menghapus entri", async () => {
    const { id } = await createEntry(admin(), {
      title: "To be deleted",
      body: "x",
    });

    await expect(deleteEntry(member(), id)).rejects.toBeInstanceOf(
      ForbiddenError
    );

    await deleteEntry(admin(), id);
    expect(await findEntry(id)).toBeUndefined();
  });

  it("lintas tenant: owner workspace lain tidak bisa mengubah, mempublikasikan, atau menghapus", async () => {
    const { id } = await createEntry(admin(), {
      title: "Cross entry",
      body: "x",
    });

    await expect(
      updateEntry(ownerB(), id, { title: "Hijack", body: "x" })
    ).rejects.toThrow("Entry not found");
    await expect(setEntryPublished(ownerB(), id, true)).rejects.toThrow(
      "Entry not found"
    );
    await expect(deleteEntry(ownerB(), id)).rejects.toThrow("Entry not found");

    const still = await findEntry(id);
    expect(still?.title).toBe("Cross entry");
    expect(still?.publishedAt).toBeNull();
  });

  it("ID yang formatnya aneh dijawab 'not found', bukan error database", async () => {
    await expect(deleteEntry(admin(), "nope")).rejects.toThrow(
      "Entry not found"
    );
  });
});