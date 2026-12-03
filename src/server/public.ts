import "server-only";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { changelogEntries, feedbackPosts, workspaces } from "@/db/schema";

// Kode di file ini melayani pengunjung ANONIM. Aturannya:
// 1) hanya workspace yang isPublic = true,
// 2) hanya kolom yang sengaja di-whitelist di bawah (tidak ada body post, komentar,
//    nama penulis, atau email),
// 3) fungsi list menerima PublicWorkspace (hasil getPublicWorkspace), bukan ID mentah,
//    supaya tidak mungkin dipanggil dengan ID dari input user.

const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;

export const PUBLIC_ROADMAP_STATUSES = [
  "planned",
  "in_progress",
  "completed",
] as const;

export async function getPublicWorkspace(slug: string) {
  if (!SLUG_PATTERN.test(slug)) return null;

  const [ws] = await db
    .select({ id: workspaces.id, name: workspaces.name, slug: workspaces.slug })
    .from(workspaces)
    .where(and(eq(workspaces.slug, slug), eq(workspaces.isPublic, true)))
    .limit(1);

  // Workspace yang tidak ada dan workspace yang privat sama-sama null,
  // jadi orang luar tidak bisa menebak workspace mana yang ada.
  return ws ?? null;
}

export type PublicWorkspace = NonNullable<
  Awaited<ReturnType<typeof getPublicWorkspace>>
>;

export async function listPublicRoadmap(ws: PublicWorkspace) {
  return db
    .select({
      title: feedbackPosts.title,
      status: feedbackPosts.status,
      voteCount: feedbackPosts.voteCount,
    })
    .from(feedbackPosts)
    .where(
      and(
        eq(feedbackPosts.workspaceId, ws.id),
        inArray(feedbackPosts.status, [...PUBLIC_ROADMAP_STATUSES]),
        eq(feedbackPosts.hiddenFromRoadmap, false)
      )
    )
    .orderBy(desc(feedbackPosts.voteCount), desc(feedbackPosts.createdAt))
    .limit(300);
}

export async function listPublicChangelog(ws: PublicWorkspace, limit = 50) {
  return db
    .select({
      id: changelogEntries.id,
      title: changelogEntries.title,
      body: changelogEntries.body,
      publishedAt: changelogEntries.publishedAt,
    })
    .from(changelogEntries)
    .where(
      and(
        eq(changelogEntries.workspaceId, ws.id),
        isNotNull(changelogEntries.publishedAt)
      )
    )
    .orderBy(desc(changelogEntries.publishedAt))
    .limit(Math.min(Math.max(limit, 1), 100));
}