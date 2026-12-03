import "server-only";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { changelogEntries, user } from "@/db/schema";
import { changelogInputSchema } from "@/lib/validators/changelog";
import { AppError } from "@/server/error";
import { assertCan, can } from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";
import { isUuid, parseInput } from "@/server/validation";

// Mengambil entri, SELALU dibatasi workspace milik ctx. ID dari client tidak dipercaya.
async function findEntry(ctx: WorkspaceContext, entryId: string) {
  if (!isUuid(entryId)) throw new AppError("Entry not found");

  const [entry] = await db
    .select({
      id: changelogEntries.id,
      publishedAt: changelogEntries.publishedAt,
    })
    .from(changelogEntries)
    .where(
      and(
        eq(changelogEntries.id, entryId),
        eq(changelogEntries.workspaceId, ctx.workspaceId)
      )
    )
    .limit(1);

  if (!entry) throw new AppError("Entry not found");
  return entry;
}

// Yang punya permission mengelola melihat semuanya (termasuk draft).
// Anggota lain hanya melihat entri yang sudah dipublikasikan.
export async function listEntries(ctx: WorkspaceContext) {
  const conditions = [eq(changelogEntries.workspaceId, ctx.workspaceId)];
  if (!can(ctx.role, "changelog:manage")) {
    conditions.push(isNotNull(changelogEntries.publishedAt));
  }

  return db
    .select({
      id: changelogEntries.id,
      title: changelogEntries.title,
      body: changelogEntries.body,
      publishedAt: changelogEntries.publishedAt,
      createdAt: changelogEntries.createdAt,
      authorName: user.name,
    })
    .from(changelogEntries)
    .leftJoin(user, eq(changelogEntries.authorId, user.id))
    .where(and(...conditions))
    .orderBy(
      desc(
        sql`coalesce(${changelogEntries.publishedAt}, ${changelogEntries.createdAt})`
      )
    );
}

export async function createEntry(
  ctx: WorkspaceContext,
  input: { title: string; body: string }
) {
  assertCan(ctx.role, "changelog:manage");
  const data = parseInput(changelogInputSchema, input);

  // Entri baru selalu berupa draft
  const [entry] = await db
    .insert(changelogEntries)
    .values({
      workspaceId: ctx.workspaceId,
      authorId: ctx.userId,
      title: data.title,
      body: data.body,
    })
    .returning({ id: changelogEntries.id });

  return entry;
}

export async function updateEntry(
  ctx: WorkspaceContext,
  entryId: string,
  input: { title: string; body: string }
) {
  assertCan(ctx.role, "changelog:manage");
  const data = parseInput(changelogInputSchema, input);
  const entry = await findEntry(ctx, entryId);

  await db
    .update(changelogEntries)
    .set({ title: data.title, body: data.body, updatedAt: new Date() })
    .where(
      and(
        eq(changelogEntries.id, entry.id),
        eq(changelogEntries.workspaceId, ctx.workspaceId)
      )
    );
}

export async function setEntryPublished(
  ctx: WorkspaceContext,
  entryId: string,
  published: boolean
) {
  assertCan(ctx.role, "changelog:manage");
  if (typeof published !== "boolean") throw new AppError("Invalid value");

  const entry = await findEntry(ctx, entryId);

  await db
    .update(changelogEntries)
    .set({
      // Publish ulang tidak mengubah tanggal terbit yang sudah ada
      publishedAt: published ? (entry.publishedAt ?? new Date()) : null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(changelogEntries.id, entry.id),
        eq(changelogEntries.workspaceId, ctx.workspaceId)
      )
    );
}

export async function deleteEntry(ctx: WorkspaceContext, entryId: string) {
  assertCan(ctx.role, "changelog:manage");
  const entry = await findEntry(ctx, entryId);

  await db
    .delete(changelogEntries)
    .where(
      and(
        eq(changelogEntries.id, entry.id),
        eq(changelogEntries.workspaceId, ctx.workspaceId)
      )
    );
}