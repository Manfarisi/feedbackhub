import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workspaces } from "@/db/schema";
import { AppError } from "@/server/error";
import { assertCan } from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";

export async function getWorkspaceSettings(ctx: WorkspaceContext) {
  const [row] = await db
    .select({ isPublic: workspaces.isPublic })
    .from(workspaces)
    .where(eq(workspaces.id, ctx.workspaceId))
    .limit(1);

  if (!row) throw new AppError("Workspace not found");
  return row;
}

export async function setWorkspacePublic(
  ctx: WorkspaceContext,
  isPublic: boolean
) {
  assertCan(ctx.role, "workspace:update");
  if (typeof isPublic !== "boolean") throw new AppError("Invalid value");

  // Hanya workspace milik ctx yang bisa diubah
  await db
    .update(workspaces)
    .set({ isPublic })
    .where(eq(workspaces.id, ctx.workspaceId));
}