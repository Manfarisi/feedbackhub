import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  feedbackComments,
  feedbackVotes,
  memberships,
  user,
  workspaces,
} from "@/db/schema";
import type { WorkspaceRole } from "@/db/schema";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  listPosts,
  setVote,
  updatePost,
  updatePostStatus,
} from "@/server/feedback";
import type { WorkspaceContext } from "@/server/tenant";
import { createWorkspace } from "@/server/workspaces";
import { ForbiddenError } from "@/server/error";

type TestUser = { id: string; email: string };
type Ws = { id: string; name: string; slug: string };

const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];

async function makeUser(label: string): Promise<TestUser> {
  const id = randomUUID();
  const email = `${label}-${id}@test.local`;
  await db.insert(user).values({
    id,
    name: `Test ${label}`,
    email,
    emailVerified: true,
  });
  createdUserIds.push(id);
  return { id, email };
}

async function makeWorkspace(ownerId: string, name: string): Promise<Ws> {
  const ws = await createWorkspace(ownerId, name);
  createdWorkspaceIds.push(ws.id);
  return ws;
}

function ctxOf(ws: Ws, userId: string, role: WorkspaceRole): WorkspaceContext {
  return {
    userId,
    workspaceId: ws.id,
    workspaceName: ws.name,
    workspaceSlug: ws.slug,
    role,
  };
}

async function votesInDb(postId: string) {
  const rows = await db
    .select()
    .from(feedbackVotes)
    .where(eq(feedbackVotes.postId, postId));
  return rows.length;
}

async function commentsInDb(postId: string) {
  const rows = await db
    .select()
    .from(feedbackComments)
    .where(eq(feedbackComments.postId, postId));
  return rows.length;
}

describe("feedback", () => {
  let alice: TestUser; // owner wsA
  let carol: TestUser; // admin wsA
  let dave: TestUser; // member wsA
  let erin: TestUser; // member wsA
  let bob: TestUser; // owner wsB
  let wsA: Ws;
  let wsB: Ws;

  const owner = () => ctxOf(wsA, alice.id, "owner");
  const admin = () => ctxOf(wsA, carol.id, "admin");
  const member = () => ctxOf(wsA, dave.id, "member");
  const member2 = () => ctxOf(wsA, erin.id, "member");
  const ownerB = () => ctxOf(wsB, bob.id, "owner");

  async function newPost(ctx: WorkspaceContext, title = "Dark mode please") {
    return createPost(ctx, { title, body: "Some details" });
  }

  beforeAll(async () => {
    alice = await makeUser("alice");
    carol = await makeUser("carol");
    dave = await makeUser("dave");
    erin = await makeUser("erin");
    bob = await makeUser("bob");

    wsA = await makeWorkspace(alice.id, "Workspace A");
    wsB = await makeWorkspace(bob.id, "Workspace B");

    await db.insert(memberships).values([
      { workspaceId: wsA.id, userId: carol.id, role: "admin" },
      { workspaceId: wsA.id, userId: dave.id, role: "member" },
      { workspaceId: wsA.id, userId: erin.id, role: "member" },
    ]);
  });

  afterAll(async () => {
    // Hapus workspace dulu (post, vote, komentar ikut terhapus lewat cascade), baru user
    if (createdWorkspaceIds.length > 0) {
      await db
        .delete(workspaces)
        .where(inArray(workspaces.id, createdWorkspaceIds));
    }
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
  });

  // ---------- Membuat & membaca ----------

  it("anggota biasa boleh membuat post, dan otomatis memberi vote pertama", async () => {
    const { id } = await newPost(member());
    const post = await getPost(member(), id);

    expect(post.status).toBe("open");
    expect(post.voteCount).toBe(1);
    expect(post.hasVoted).toBe(true);
    expect(post.authorName).toBe("Test dave");
    expect(await votesInDb(id)).toBe(1);
  });

  it("validasi: judul terlalu pendek atau terlalu panjang ditolak", async () => {
    await expect(createPost(member(), { title: "ab" })).rejects.toThrow(
      "at least 3"
    );
    await expect(
      createPost(member(), { title: "x".repeat(121) })
    ).rejects.toThrow("at most 120");
  });

  it("lintas tenant: listPosts hanya berisi post workspace sendiri", async () => {
    const a = await newPost(owner(), "Only in A");
    const b = await newPost(ownerB(), "Only in B");

    const idsA = (await listPosts(owner(), { limit: 50 })).map((p) => p.id);
    const idsB = (await listPosts(ownerB(), { limit: 50 })).map((p) => p.id);

    expect(idsA).toContain(a.id);
    expect(idsA).not.toContain(b.id);
    expect(idsB).toContain(b.id);
    expect(idsB).not.toContain(a.id);
  });

  it("lintas tenant: getPost workspace lain ditolak, ID aneh juga 'not found'", async () => {
    const a = await newPost(owner(), "Secret A");

    await expect(getPost(ownerB(), a.id)).rejects.toThrow("Post not found");
    await expect(getPost(owner(), "not-a-uuid")).rejects.toThrow(
      "Post not found"
    );
  });

  it("sort 'top' mengurutkan berdasarkan vote, dan filter status bekerja", async () => {
    const low = await newPost(owner(), "Low votes");
    const high = await newPost(owner(), "High votes");
    await setVote(member(), high.id, true);
    await setVote(admin(), high.id, true);

    const top = (await listPosts(owner(), { sort: "top", limit: 50 })).map(
      (p) => p.id
    );
    expect(top.indexOf(high.id)).toBeGreaterThanOrEqual(0);
    expect(top.indexOf(high.id)).toBeLessThan(top.indexOf(low.id));

    await updatePostStatus(admin(), low.id, "planned");
    const planned = (
      await listPosts(owner(), { status: "planned", limit: 50 })
    ).map((p) => p.id);
    expect(planned).toContain(low.id);
    expect(planned).not.toContain(high.id);
  });

  // ---------- Vote ----------

  it("vote bersifat idempoten: vote dua kali tidak menggandakan, cabut dua kali tidak minus", async () => {
    const { id } = await newPost(owner(), "Vote me");

    const first = await setVote(member(), id, true);
    expect(first).toEqual({ voted: true, voteCount: 2 });

    const again = await setVote(member(), id, true);
    expect(again.voteCount).toBe(2);

    const removed = await setVote(member(), id, false);
    expect(removed).toEqual({ voted: false, voteCount: 1 });

    const removedAgain = await setVote(member(), id, false);
    expect(removedAgain.voteCount).toBe(1);

    const post = await getPost(owner(), id);
    expect(post.voteCount).toBe(await votesInDb(id));
  });

  it("request vote bersamaan dari user yang sama hanya dihitung sekali", async () => {
    const { id } = await newPost(owner(), "Race condition");

    await Promise.all(
      Array.from({ length: 5 }, () => setVote(member(), id, true))
    );

    const post = await getPost(owner(), id);
    expect(post.voteCount).toBe(2); // 1 dari penulis + 1 dari dave
    expect(post.voteCount).toBe(await votesInDb(id));
  });

  it("post yang closed tidak menerima vote baru, tapi vote boleh dicabut", async () => {
    const { id } = await newPost(owner(), "Will be closed");
    await updatePostStatus(admin(), id, "closed");

    await expect(setVote(member(), id, true)).rejects.toThrow(
      "Voting is closed"
    );

    const removed = await setVote(owner(), id, false);
    expect(removed.voteCount).toBe(0);
  });

  it("lintas tenant: tidak bisa vote post workspace lain", async () => {
    const { id } = await newPost(owner(), "Cross vote");

    await expect(setVote(ownerB(), id, true)).rejects.toThrow("Post not found");

    const post = await getPost(owner(), id);
    expect(post.voteCount).toBe(1);
  });

  // ---------- Status ----------

  it("hanya moderator yang boleh mengubah status", async () => {
    const { id } = await newPost(member(), "Status test");

    await expect(
      updatePostStatus(member(), id, "planned")
    ).rejects.toBeInstanceOf(ForbiddenError);

    await updatePostStatus(admin(), id, "planned");
    expect((await getPost(owner(), id)).status).toBe("planned");
  });

  it("status tidak valid ditolak", async () => {
    const { id } = await newPost(owner(), "Bad status");

    await expect(
      updatePostStatus(admin(), id, "hacked" as never)
    ).rejects.toThrow("Invalid status");
    expect((await getPost(owner(), id)).status).toBe("open");
  });

  it("lintas tenant: owner workspace lain tidak bisa mengubah status", async () => {
    const { id } = await newPost(owner(), "Cross status");

    await expect(updatePostStatus(ownerB(), id, "closed")).rejects.toThrow(
      "Post not found"
    );
    expect((await getPost(owner(), id)).status).toBe("open");
  });

  // ---------- Edit & hapus post ----------

  it("penulis boleh mengedit post sendiri, anggota lain tidak, admin boleh", async () => {
    const { id } = await newPost(member(), "Original title");

    await updatePost(member(), id, { title: "Edited title", body: "new" });
    expect((await getPost(owner(), id)).title).toBe("Edited title");

    await expect(
      updatePost(member2(), id, { title: "Hijacked" })
    ).rejects.toBeInstanceOf(ForbiddenError);

    await updatePost(admin(), id, { title: "Edited by admin" });
    expect((await getPost(owner(), id)).title).toBe("Edited by admin");
  });

  it("lintas tenant: tidak bisa mengedit post workspace lain", async () => {
    const { id } = await newPost(owner(), "Cross edit");

    await expect(updatePost(ownerB(), id, { title: "Hijacked" })).rejects.toThrow(
      "Post not found"
    );
  });

  it("hapus post: penulis boleh, anggota lain tidak, dan vote serta komentar ikut terhapus", async () => {
    const { id } = await newPost(member(), "To be deleted");
    await createComment(owner(), id, { body: "A comment" });
    await setVote(member2(), id, true);

    await expect(deletePost(member2(), id)).rejects.toBeInstanceOf(
      ForbiddenError
    );

    await deletePost(member(), id);

    await expect(getPost(owner(), id)).rejects.toThrow("Post not found");
    expect(await votesInDb(id)).toBe(0);
    expect(await commentsInDb(id)).toBe(0);
  });

  it("admin boleh menghapus post milik orang lain", async () => {
    const { id } = await newPost(member(), "Admin will delete");

    await deletePost(admin(), id);
    await expect(getPost(owner(), id)).rejects.toThrow("Post not found");
  });

  // ---------- Komentar ----------

  it("komentar tampil berurutan dan menambah commentCount", async () => {
    const { id } = await newPost(owner(), "Comment thread");

    await createComment(member(), id, { body: "First" });
    await createComment(admin(), id, { body: "Second" });

    const list = await listComments(owner(), id);
    expect(list.map((c) => c.body)).toEqual(["First", "Second"]);
    expect((await getPost(owner(), id)).commentCount).toBe(2);
  });

  it("komentar kosong ditolak", async () => {
    const { id } = await newPost(owner(), "Empty comment");

    await expect(createComment(member(), id, { body: "   " })).rejects.toThrow(
      "can't be empty"
    );
  });

  it("lintas tenant: tidak bisa membaca atau menulis komentar di post workspace lain", async () => {
    const { id } = await newPost(owner(), "Cross comment");

    await expect(
      createComment(ownerB(), id, { body: "intruder" })
    ).rejects.toThrow("Post not found");
    await expect(listComments(ownerB(), id)).rejects.toThrow("Post not found");
    expect(await commentsInDb(id)).toBe(0);
  });

  it("hapus komentar: penulis dan admin boleh, anggota lain tidak, workspace lain tidak", async () => {
    const { id } = await newPost(owner(), "Delete comments");
    const own = await createComment(member(), id, { body: "mine" });
    const other = await createComment(member(), id, { body: "also mine" });

    await expect(deleteComment(member2(), own.id)).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(deleteComment(ownerB(), own.id)).rejects.toThrow(
      "Comment not found"
    );

    await deleteComment(member(), own.id); // penulis
    await deleteComment(admin(), other.id); // moderator

    expect(await commentsInDb(id)).toBe(0);
  });
});