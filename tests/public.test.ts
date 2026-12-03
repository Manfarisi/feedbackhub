import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEntry, setEntryPublished } from "@/server/changelog";
import { ForbiddenError } from "@/server/error";
import { createPost, setVote, updatePostStatus } from "@/server/feedback";
import type { FeedbackStatus } from "@/lib/feedback-status";
import {
  getPublicWorkspace,
  listPublicChangelog,
  listPublicRoadmap,
} from "@/server/public";
import { getPostRoadmapHidden, setPostRoadmapHidden } from "@/server/roadmap";
import { getWorkspaceSettings, setWorkspacePublic } from "@/server/settings";
import type { WorkspaceContext } from "@/server/tenant";
import { createFactory } from "./helpers/factory";
import type { TestUser, TestWorkspace } from "./helpers/factory";

const f = createFactory();

describe("halaman publik", () => {
  let alice: TestUser; // owner wsPub, wsPriv, wsToggle
  let carol: TestUser; // admin wsPub, wsToggle
  let dave: TestUser; // member wsPub, wsToggle
  let bob: TestUser; // owner wsB
  let wsPub: TestWorkspace; // diaktifkan publik
  let wsPriv: TestWorkspace; // tidak pernah diaktifkan
  let wsToggle: TestWorkspace; // untuk tes nyala/mati
  let wsB: TestWorkspace; // tenant lain, juga publik

  const ownerPub = () => f.ctxOf(wsPub, alice.id, "owner");
  const adminPub = () => f.ctxOf(wsPub, carol.id, "admin");
  const memberPub = () => f.ctxOf(wsPub, dave.id, "member");
  const ownerB = () => f.ctxOf(wsB, bob.id, "owner");

  async function postWithStatus(
    author: WorkspaceContext,
    moderator: WorkspaceContext,
    title: string,
    status?: FeedbackStatus
  ) {
    const { id } = await createPost(author, { title });
    if (status) await updatePostStatus(moderator, id, status);
    return id;
  }

  async function roadmapTitles(slug: string) {
    const ws = await getPublicWorkspace(slug);
    if (!ws) throw new Error("Workspace tidak publik");
    return (await listPublicRoadmap(ws)).map((r) => r.title);
  }

  async function changelogTitles(slug: string) {
    const ws = await getPublicWorkspace(slug);
    if (!ws) throw new Error("Workspace tidak publik");
    return (await listPublicChangelog(ws)).map((e) => e.title);
  }

  beforeAll(async () => {
    alice = await f.makeUser("alice");
    carol = await f.makeUser("carol");
    dave = await f.makeUser("dave");
    bob = await f.makeUser("bob");

    wsPub = await f.makeWorkspace(alice.id, "Public WS");
    wsPriv = await f.makeWorkspace(alice.id, "Private WS");
    wsToggle = await f.makeWorkspace(alice.id, "Toggle WS");
    wsB = await f.makeWorkspace(bob.id, "Other tenant");

    for (const ws of [wsPub, wsToggle]) {
      await f.addMember(ws, carol.id, "admin");
      await f.addMember(ws, dave.id, "member");
    }

    await setWorkspacePublic(ownerPub(), true);
    await setWorkspacePublic(ownerB(), true);
  });

  afterAll(async () => {
    await f.cleanup();
  });

  // ---------- Pengaturan publik ----------

  it("workspace privat secara default dan tidak bisa diakses publik", async () => {
    const settings = await getWorkspaceSettings(
      f.ctxOf(wsPriv, alice.id, "owner")
    );
    expect(settings.isPublic).toBe(false);
    expect(await getPublicWorkspace(wsPriv.slug)).toBeNull();
  });

  it("workspace publik hanya mengekspos id, nama, dan slug", async () => {
    const ws = await getPublicWorkspace(wsPub.slug);
    expect(ws).toEqual({ id: wsPub.id, name: wsPub.name, slug: wsPub.slug });
  });

  it("member tidak boleh mengaktifkan halaman publik, admin dan owner boleh", async () => {
    await expect(
      setWorkspacePublic(f.ctxOf(wsToggle, dave.id, "member"), true)
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await getPublicWorkspace(wsToggle.slug)).toBeNull();

    await setWorkspacePublic(f.ctxOf(wsToggle, carol.id, "admin"), true);
    expect(await getPublicWorkspace(wsToggle.slug)).not.toBeNull();

    await setWorkspacePublic(f.ctxOf(wsToggle, alice.id, "owner"), false);
    expect(await getPublicWorkspace(wsToggle.slug)).toBeNull();
  });

  it("slug dengan format aneh ditolak", async () => {
    expect(await getPublicWorkspace("../etc/passwd")).toBeNull();
    expect(await getPublicWorkspace("A B")).toBeNull();
    expect(await getPublicWorkspace("")).toBeNull();
    expect(await getPublicWorkspace("x".repeat(100))).toBeNull();
  });

  // ---------- Roadmap publik ----------

  it("roadmap hanya berisi planned, in progress, dan completed yang tidak disembunyikan", async () => {
    await postWithStatus(ownerPub(), adminPub(), "RM open");
    await postWithStatus(ownerPub(), adminPub(), "RM planned", "planned");
    await postWithStatus(ownerPub(), adminPub(), "RM progress", "in_progress");
    await postWithStatus(ownerPub(), adminPub(), "RM done", "completed");
    await postWithStatus(ownerPub(), adminPub(), "RM closed", "closed");

    const hiddenId = await postWithStatus(
      ownerPub(),
      adminPub(),
      "RM hidden planned",
      "planned"
    );
    await setPostRoadmapHidden(adminPub(), hiddenId, true);

    const titles = await roadmapTitles(wsPub.slug);
    expect(titles).toEqual(
      expect.arrayContaining(["RM planned", "RM progress", "RM done"])
    );
    expect(titles).not.toContain("RM open");
    expect(titles).not.toContain("RM closed");
    expect(titles).not.toContain("RM hidden planned");
  });

  it("roadmap tidak membocorkan data sensitif: hanya title, status, dan voteCount", async () => {
    await postWithStatus(ownerPub(), adminPub(), "RM keys", "planned");

    const ws = await getPublicWorkspace(wsPub.slug);
    const rows = await listPublicRoadmap(ws!);

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(["status", "title", "voteCount"]);
    }
  });

  it("roadmap diurutkan berdasarkan jumlah vote", async () => {
    await postWithStatus(ownerPub(), adminPub(), "RM order low", "planned");
    const highId = await postWithStatus(
      ownerPub(),
      adminPub(),
      "RM order high",
      "planned"
    );
    await setVote(adminPub(), highId, true);
    await setVote(memberPub(), highId, true);

    const titles = await roadmapTitles(wsPub.slug);
    expect(titles.indexOf("RM order high")).toBeGreaterThanOrEqual(0);
    expect(titles.indexOf("RM order high")).toBeLessThan(
      titles.indexOf("RM order low")
    );
  });

  it("lintas tenant: roadmap hanya berisi post workspace itu sendiri", async () => {
    await postWithStatus(
      ownerB(),
      ownerB(),
      "RM tenant B only",
      "planned"
    );
    await postWithStatus(
      ownerPub(),
      adminPub(),
      "RM tenant Pub only",
      "planned"
    );

    const titlesPub = await roadmapTitles(wsPub.slug);
    const titlesB = await roadmapTitles(wsB.slug);

    expect(titlesPub).toContain("RM tenant Pub only");
    expect(titlesPub).not.toContain("RM tenant B only");
    expect(titlesB).toContain("RM tenant B only");
    expect(titlesB).not.toContain("RM tenant Pub only");
  });

  it("moderator bisa menyembunyikan post dari roadmap, member tidak, workspace lain tidak", async () => {
    const id = await postWithStatus(
      ownerPub(),
      adminPub(),
      "RM hideable",
      "planned"
    );
    expect(await roadmapTitles(wsPub.slug)).toContain("RM hideable");

    await expect(
      setPostRoadmapHidden(memberPub(), id, true)
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setPostRoadmapHidden(ownerB(), id, true)).rejects.toThrow(
      "Post not found"
    );
    expect(await getPostRoadmapHidden(adminPub(), id)).toBe(false);

    await setPostRoadmapHidden(adminPub(), id, true);
    expect(await getPostRoadmapHidden(adminPub(), id)).toBe(true);
    expect(await roadmapTitles(wsPub.slug)).not.toContain("RM hideable");

    await setPostRoadmapHidden(adminPub(), id, false);
    expect(await roadmapTitles(wsPub.slug)).toContain("RM hideable");
  });

  // ---------- Changelog publik ----------

  it("changelog publik hanya berisi entri yang sudah dipublikasikan dan hanya dari workspace itu", async () => {
    await createEntry(adminPub(), { title: "CL draft only", body: "wip" });

    const published = await createEntry(adminPub(), {
      title: "CL published",
      body: "released",
    });
    await setEntryPublished(adminPub(), published.id, true);

    const otherTenant = await createEntry(ownerB(), {
      title: "CL tenant B",
      body: "other",
    });
    await setEntryPublished(ownerB(), otherTenant.id, true);

    const titles = await changelogTitles(wsPub.slug);
    expect(titles).toContain("CL published");
    expect(titles).not.toContain("CL draft only");
    expect(titles).not.toContain("CL tenant B");
  });

  it("changelog publik hanya mengekspos id, title, body, dan publishedAt", async () => {
    const ws = await getPublicWorkspace(wsPub.slug);
    const rows = await listPublicChangelog(ws!);

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual([
        "body",
        "id",
        "publishedAt",
        "title",
      ]);
    }
  });
});