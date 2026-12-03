"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getErrorMessage } from "@/server/error";
import { setPostRoadmapHidden } from "@/server/roadmap";
import { requireWorkspace } from "@/server/tenant";

const inputSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,60}$/),
  postId: z.uuid(),
  hidden: z.boolean(),
});

export async function setRoadmapHiddenAction(input: {
  slug: string;
  postId: string;
  hidden: boolean;
}): Promise<{ error?: string }> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await setPostRoadmapHidden(ctx, parsed.data.postId, parsed.data.hidden);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  revalidatePath(`/w/${ctx.workspaceSlug}/posts/${parsed.data.postId}`);
  return {};
}