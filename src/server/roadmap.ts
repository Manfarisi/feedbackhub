import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { feedbackPosts } from "@/db/schema";
import { AppError } from "@/server/error";
import { assertCan } from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";
import { isUuid } from "@/server/validation";

async function findPost(ctx: WorkspaceContext, postId: string) {
  if (!isUuid(postId)) throw new AppError("Post not found");

  const [post] = await db
    .select({
      id: feedbackPosts.id,
      hidden: feedbackPosts.hiddenFromRoadmap,
    })
    .from(feedbackPosts)
    .where(
      and(
        eq(feedbackPosts.id, postId),
        eq(feedbackPosts.workspaceId, ctx.workspaceId)
      )
    )
    .limit(1);

  if (!post) throw new AppError("Post not found");
  return post;
}

export async function getPostRoadmapHidden(
  ctx: WorkspaceContext,
  postId: string
) {
  const post = await findPost(ctx, postId);
  return post.hidden;
}

export async function setPostRoadmapHidden(
  ctx: WorkspaceContext,
  postId: string,
  hidden: boolean
) {
  assertCan(ctx.role, "feedback:moderate");
  if (typeof hidden !== "boolean") throw new AppError("Invalid value");

  const post = await findPost(ctx, postId);

  await db
    .update(feedbackPosts)
    .set({ hiddenFromRoadmap: hidden, updatedAt: new Date() })
    .where(
      and(
        eq(feedbackPosts.id, post.id),
        eq(feedbackPosts.workspaceId, ctx.workspaceId)
      )
    );
}