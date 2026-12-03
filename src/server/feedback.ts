import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { ZodType } from "zod";
import { db } from "@/db";
import {
  feedbackComments,
  feedbackPosts,
  feedbackVotes,
  user,
} from "@/db/schema";
import type { FeedbackStatus } from "@/lib/feedback-status";
import {
  commentInputSchema,
  postInputSchema,
  statusSchema,
} from "@/lib/validators/feedback";
import { AppError, ForbiddenError } from "@/server/error";
import { assertCan, canModifyContent } from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";

export type PostSort = "top" | "new";

function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError(result.error.issues[0].message);
  return result.data;
}

function isUuid(value: string) {
  return z.uuid().safeParse(value).success;
}

// Mengambil post, SELALU dibatasi workspace milik ctx. ID dari client tidak dipercaya.
// ID yang formatnya bukan UUID diperlakukan sama seperti "tidak ditemukan"
// (bukan error 500 dari database).
async function findPost(ctx: WorkspaceContext, postId: string) {
  if (!isUuid(postId)) throw new AppError("Post not found");

  const [post] = await db
    .select({
      id: feedbackPosts.id,
      status: feedbackPosts.status,
      authorId: feedbackPosts.authorId,
    })
    .from(feedbackPosts)
    .where(
      and(
        eq(feedbackPosts.id, postId),
        eq(feedbackPosts.workspaceId, ctx.workspaceId),
      ),
    )
    .limit(1);

  if (!post) throw new AppError("Post not found");
  return post;
}

// ---------- Posts ----------

export async function listPosts(
  ctx: WorkspaceContext,
  opts: {
    status?: FeedbackStatus;
    sort?: PostSort;
    limit?: number;
    offset?: number;
  } = {},
) {
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
  const offset = Math.max(opts.offset ?? 0, 0);

  const conditions = [eq(feedbackPosts.workspaceId, ctx.workspaceId)];
  if (opts.status) conditions.push(eq(feedbackPosts.status, opts.status));

  const order =
    opts.sort === "new"
      ? [desc(feedbackPosts.createdAt)]
      : [desc(feedbackPosts.voteCount), desc(feedbackPosts.createdAt)];

  return db
    .select({
      id: feedbackPosts.id,
      title: feedbackPosts.title,
      status: feedbackPosts.status,
      voteCount: feedbackPosts.voteCount,
      createdAt: feedbackPosts.createdAt,
      authorName: sql<
        string | null
      >`coalesce(${user.name}, ${feedbackPosts.submitterName})`,
      commentCount: sql<number>`(select count(*)::int from ${feedbackComments} where ${feedbackComments.postId} = ${feedbackPosts.id})`,
      hasVoted: sql<boolean>`exists (select 1 from ${feedbackVotes} where ${feedbackVotes.postId} = ${feedbackPosts.id} and ${feedbackVotes.userId} = ${ctx.userId})`,
    })
    .from(feedbackPosts)
    .leftJoin(user, eq(feedbackPosts.authorId, user.id))
    .where(and(...conditions))
    .orderBy(...order)
    .limit(limit)
    .offset(offset);
}

export async function getPost(ctx: WorkspaceContext, postId: string) {
  if (!isUuid(postId)) throw new AppError("Post not found");

  const [post] = await db
    .select({
      id: feedbackPosts.id,
      title: feedbackPosts.title,
      body: feedbackPosts.body,
      status: feedbackPosts.status,
      voteCount: feedbackPosts.voteCount,
      authorId: feedbackPosts.authorId,
      authorName: sql<
        string | null
      >`coalesce(${user.name}, ${feedbackPosts.submitterName})`,
      createdAt: feedbackPosts.createdAt,
      updatedAt: feedbackPosts.updatedAt,
      commentCount: sql<number>`(select count(*)::int from ${feedbackComments} where ${feedbackComments.postId} = ${feedbackPosts.id})`,
      hasVoted: sql<boolean>`exists (select 1 from ${feedbackVotes} where ${feedbackVotes.postId} = ${feedbackPosts.id} and ${feedbackVotes.userId} = ${ctx.userId})`,
    })
    .from(feedbackPosts)
    .leftJoin(user, eq(feedbackPosts.authorId, user.id))
    .where(
      and(
        eq(feedbackPosts.id, postId),
        eq(feedbackPosts.workspaceId, ctx.workspaceId),
      ),
    )
    .limit(1);

  if (!post) throw new AppError("Post not found");
  return post;
}

export async function createPost(
  ctx: WorkspaceContext,
  input: { title: string; body?: string },
) {
  assertCan(ctx.role, "feedback:create");
  const data = parseInput(postInputSchema, input);

  return db.transaction(async (tx) => {
    // Pembuat post otomatis memberi vote pertama
    const [post] = await tx
      .insert(feedbackPosts)
      .values({
        workspaceId: ctx.workspaceId,
        authorId: ctx.userId,
        title: data.title,
        body: data.body,
        voteCount: 1,
      })
      .returning({ id: feedbackPosts.id });

    await tx.insert(feedbackVotes).values({
      postId: post.id,
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
    });

    return post;
  });
}

export async function updatePost(
  ctx: WorkspaceContext,
  postId: string,
  input: { title: string; body?: string },
) {
  const post = await findPost(ctx, postId);

  if (!canModifyContent(ctx.role, post.authorId === ctx.userId)) {
    throw new ForbiddenError();
  }

  const data = parseInput(postInputSchema, input);

  await db
    .update(feedbackPosts)
    .set({ title: data.title, body: data.body, updatedAt: new Date() })
    .where(
      and(
        eq(feedbackPosts.id, post.id),
        eq(feedbackPosts.workspaceId, ctx.workspaceId),
      ),
    );
}

export async function updatePostStatus(
  ctx: WorkspaceContext,
  postId: string,
  status: FeedbackStatus,
) {
  assertCan(ctx.role, "feedback:moderate");
  const nextStatus = parseInput(statusSchema, status);
  const post = await findPost(ctx, postId);

  await db
    .update(feedbackPosts)
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(
      and(
        eq(feedbackPosts.id, post.id),
        eq(feedbackPosts.workspaceId, ctx.workspaceId),
      ),
    );
}

export async function deletePost(ctx: WorkspaceContext, postId: string) {
  const post = await findPost(ctx, postId);

  if (!canModifyContent(ctx.role, post.authorId === ctx.userId)) {
    throw new ForbiddenError();
  }

  // Vote dan komentar ikut terhapus lewat ON DELETE CASCADE
  await db
    .delete(feedbackPosts)
    .where(
      and(
        eq(feedbackPosts.id, post.id),
        eq(feedbackPosts.workspaceId, ctx.workspaceId),
      ),
    );
}

// ---------- Votes ----------

// Idempoten: client mengirim state yang DIINGINKAN (voted true/false), bukan "toggle".
// Klik ganda atau request yang diulang tidak akan membuat hitungan melenceng.
export async function setVote(
  ctx: WorkspaceContext,
  postId: string,
  voted: boolean,
) {
  assertCan(ctx.role, "feedback:vote");
  const post = await findPost(ctx, postId);

  return db.transaction(async (tx) => {
    if (voted) {
      if (post.status === "closed") {
        throw new AppError("Voting is closed for this post");
      }

      // PK (post_id, user_id) menjamin satu vote per user.
      // Hitungan hanya naik kalau baris BENAR-BENAR baru masuk.
      const inserted = await tx
        .insert(feedbackVotes)
        .values({
          postId: post.id,
          userId: ctx.userId,
          workspaceId: ctx.workspaceId,
        })
        .onConflictDoNothing()
        .returning({ postId: feedbackVotes.postId });

      if (inserted.length > 0) {
        await tx
          .update(feedbackPosts)
          .set({ voteCount: sql`${feedbackPosts.voteCount} + 1` })
          .where(
            and(
              eq(feedbackPosts.id, post.id),
              eq(feedbackPosts.workspaceId, ctx.workspaceId),
            ),
          );
      }
    } else {
      const deleted = await tx
        .delete(feedbackVotes)
        .where(
          and(
            eq(feedbackVotes.postId, post.id),
            eq(feedbackVotes.userId, ctx.userId),
            eq(feedbackVotes.workspaceId, ctx.workspaceId),
          ),
        )
        .returning({ postId: feedbackVotes.postId });

      if (deleted.length > 0) {
        await tx
          .update(feedbackPosts)
          .set({ voteCount: sql`${feedbackPosts.voteCount} - 1` })
          .where(
            and(
              eq(feedbackPosts.id, post.id),
              eq(feedbackPosts.workspaceId, ctx.workspaceId),
            ),
          );
      }
    }

    const [row] = await tx
      .select({ voteCount: feedbackPosts.voteCount })
      .from(feedbackPosts)
      .where(eq(feedbackPosts.id, post.id));

    return { voted, voteCount: row.voteCount };
  });
}

// ---------- Comments ----------

export async function listComments(ctx: WorkspaceContext, postId: string) {
  const post = await findPost(ctx, postId);

  return db
    .select({
      id: feedbackComments.id,
      body: feedbackComments.body,
      createdAt: feedbackComments.createdAt,
      authorId: feedbackComments.authorId,
      authorName: user.name,
    })
    .from(feedbackComments)
    .leftJoin(user, eq(feedbackComments.authorId, user.id))
    .where(
      and(
        eq(feedbackComments.postId, post.id),
        eq(feedbackComments.workspaceId, ctx.workspaceId),
      ),
    )
    .orderBy(asc(feedbackComments.createdAt));
}

export async function createComment(
  ctx: WorkspaceContext,
  postId: string,
  input: { body: string },
) {
  assertCan(ctx.role, "feedback:comment");
  const data = parseInput(commentInputSchema, input);
  const post = await findPost(ctx, postId);

  const [comment] = await db
    .insert(feedbackComments)
    .values({
      workspaceId: ctx.workspaceId,
      postId: post.id,
      authorId: ctx.userId,
      body: data.body,
    })
    .returning({ id: feedbackComments.id });

  return comment;
}

export async function deleteComment(ctx: WorkspaceContext, commentId: string) {
  if (!isUuid(commentId)) throw new AppError("Comment not found");

  const [comment] = await db
    .select({ id: feedbackComments.id, authorId: feedbackComments.authorId })
    .from(feedbackComments)
    .where(
      and(
        eq(feedbackComments.id, commentId),
        eq(feedbackComments.workspaceId, ctx.workspaceId),
      ),
    )
    .limit(1);

  if (!comment) throw new AppError("Comment not found");

  if (!canModifyContent(ctx.role, comment.authorId === ctx.userId)) {
    throw new ForbiddenError();
  }

  await db
    .delete(feedbackComments)
    .where(
      and(
        eq(feedbackComments.id, comment.id),
        eq(feedbackComments.workspaceId, ctx.workspaceId),
      ),
    );
}
