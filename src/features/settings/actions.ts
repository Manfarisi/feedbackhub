"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getErrorMessage } from "@/server/error";
import { setWorkspacePublic } from "@/server/settings";
import { requireWorkspace } from "@/server/tenant";

const inputSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,60}$/),
  isPublic: z.boolean(),
});

export async function setWorkspacePublicAction(input: {
  slug: string;
  isPublic: boolean;
}): Promise<{ error?: string }> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await setWorkspacePublic(ctx, parsed.data.isPublic);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  revalidatePath(`/w/${ctx.workspaceSlug}/settings`);
  return {};
}