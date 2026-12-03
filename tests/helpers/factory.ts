import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { memberships, user, workspaces } from "@/db/schema";
import type { WorkspaceRole } from "@/db/schema";
import type { WorkspaceContext } from "@/server/tenant";
import { createWorkspace } from "@/server/workspaces";

export type TestUser = { id: string; email: string };
export type TestWorkspace = { id: string; name: string; slug: string };

// Satu factory per file tes: mencatat semua yang dibuat, lalu cleanup() menghapusnya.
export function createFactory() {
  const userIds: string[] = [];
  const workspaceIds: string[] = [];

  async function makeUser(label: string): Promise<TestUser> {
    const id = randomUUID();
    const email = `${label}-${id}@test.local`;
    await db.insert(user).values({
      id,
      name: `Test ${label}`,
      email,
      emailVerified: true,
    });
    userIds.push(id);
    return { id, email };
  }

  async function makeWorkspace(
    ownerId: string,
    name: string
  ): Promise<TestWorkspace> {
    const ws = await createWorkspace(ownerId, name);
    workspaceIds.push(ws.id);
    return ws;
  }

  async function addMember(
    ws: TestWorkspace,
    userId: string,
    role: WorkspaceRole
  ) {
    await db
      .insert(memberships)
      .values({ workspaceId: ws.id, userId, role });
  }

  function ctxOf(
    ws: TestWorkspace,
    userId: string,
    role: WorkspaceRole
  ): WorkspaceContext {
    return {
      userId,
      workspaceId: ws.id,
      workspaceName: ws.name,
      workspaceSlug: ws.slug,
      role,
    };
  }

  // Hapus workspace dulu (semua data tenant ikut terhapus lewat cascade), baru user
  async function cleanup() {
    if (workspaceIds.length > 0) {
      await db.delete(workspaces).where(inArray(workspaces.id, workspaceIds));
    }
    if (userIds.length > 0) {
      await db.delete(user).where(inArray(user.id, userIds));
    }
  }

  return { makeUser, makeWorkspace, addMember, ctxOf, cleanup };
}