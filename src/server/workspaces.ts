import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { memberships, workspaces } from "@/db/schema";

export async function listUserWorkspaces(userId: string) {
  return db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(workspaces, eq(memberships.workspaceId, workspaces.id))
    .where(eq(memberships.userId, userId))
    .orderBy(workspaces.name);
}

// Mengembalikan data workspace HANYA kalau user tersebut adalah anggotanya.
export async function findMembership(userId: string, slug: string) {
  const rows = await db
    .select({
      workspaceId: workspaces.id,
      workspaceName: workspaces.name,
      workspaceSlug: workspaces.slug,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(workspaces, eq(memberships.workspaceId, workspaces.id))
    .where(and(eq(memberships.userId, userId), eq(workspaces.slug, slug)))
    .limit(1);

  return rows[0] ?? null;
}

function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

export async function createWorkspace(userId: string, name: string) {
  const base = slugify(name) || "workspace";

  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = `${base}-${randomBytes(3).toString("hex")}`;

    try {
      // Workspace + keanggotaan owner dibuat dalam SATU transaksi:
      // kalau salah satu gagal, dua-duanya dibatalkan.
      return await db.transaction(async (tx) => {
        const [workspace] = await tx
          .insert(workspaces)
          .values({ name, slug })
          .returning();

        await tx.insert(memberships).values({
          workspaceId: workspace.id,
          userId,
          role: "owner",
        });

        return workspace;
      });
    } catch (e) {
      if (isUniqueViolation(e)) continue; // slug bentrok, coba suffix lain
      throw e;
    }
  }

  throw new Error("Gagal membuat slug workspace yang unik");
}