import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { WorkspaceRole } from "@/db/schema";
import { requireUser } from "@/server/session";
import { findMembership } from "@/server/workspaces";

export type WorkspaceContext = {
  userId: string;
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  role: WorkspaceRole;
};

const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);

export async function requireWorkspace(
  rawSlug: string
): Promise<WorkspaceContext> {
  const user = await requireUser();

  const parsed = slugSchema.safeParse(rawSlug);
  if (!parsed.success) notFound();

  const membership = await findMembership(user.id, parsed.data);

  // Bukan anggota (atau workspace tidak ada) -> 404, bukan 403.
  if (!membership) notFound();

  return {
    userId: user.id,
    workspaceId: membership.workspaceId,
    workspaceName: membership.workspaceName,
    workspaceSlug: membership.workspaceSlug,
    role: membership.role,
  };
}