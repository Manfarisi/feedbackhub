"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { feedbackStatuses } from "@/lib/feedback-status";
import { getErrorMessage } from "@/server/error";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  setVote,
  updatePost,
  updatePostStatus,
} from "@/server/feedback";
import { requireWorkspace } from "@/server/tenant";
import type { FormState, VoteResult } from "./types";

type ActionResult = { error?: string };

// Setiap action = endpoint publik. Alurnya selalu sama:
// 1) validasi input (Zod), 2) requireWorkspace (sesi + keanggotaan),
// 3) panggil lapisan data (yang mengecek permission lagi), 4) revalidate.

const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
const idSchema = z.uuid();

function refresh(slug: string, postId?: string) {
  revalidatePath(`/w/${slug}`);
  if (postId) revalidatePath(`/w/${slug}/posts/${postId}`);
}

// ---------- Post ----------

export async function createPostAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const slug = slugSchema.safeParse(formData.get("slug"));
  if (!slug.success) return { error: "Invalid request" };

  const title = String(formData.get("title") ?? "");
  const body = String(formData.get("body") ?? "");

  const ctx = await requireWorkspace(slug.data);

  try {
    await createPost(ctx, { title, body });
  } catch (e) {
    return { error: getErrorMessage(e), values: { title, body } };
  }

  refresh(ctx.workspaceSlug);
  return { success: true };
}

export async function updatePostAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const slug = slugSchema.safeParse(formData.get("slug"));
  const postId = idSchema.safeParse(formData.get("postId"));
  if (!slug.success || !postId.success) return { error: "Invalid request" };

  const title = String(formData.get("title") ?? "");
  const body = String(formData.get("body") ?? "");

  const ctx = await requireWorkspace(slug.data);

  try {
    await updatePost(ctx, postId.data, { title, body });
  } catch (e) {
    return { error: getErrorMessage(e), values: { title, body } };
  }

  refresh(ctx.workspaceSlug, postId.data);
  return { success: true };
}

const statusInputSchema = z.object({
  slug: slugSchema,
  postId: idSchema,
  status: z.enum(feedbackStatuses),
});

export async function updatePostStatusAction(input: {
  slug: string;
  postId: string;
  status: (typeof feedbackStatuses)[number];
}): Promise<ActionResult> {
  const parsed = statusInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await updatePostStatus(ctx, parsed.data.postId, parsed.data.status);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  refresh(ctx.workspaceSlug, parsed.data.postId);
  return {};
}

const deletePostInputSchema = z.object({ slug: slugSchema, postId: idSchema });

export async function deletePostAction(input: {
  slug: string;
  postId: string;
}): Promise<ActionResult> {
  const parsed = deletePostInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await deletePost(ctx, parsed.data.postId);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  refresh(ctx.workspaceSlug);
  // redirect() sengaja di luar try/catch (redirect bekerja dengan melempar error khusus)
  redirect(`/w/${ctx.workspaceSlug}`);
}

// ---------- Vote ----------

const voteInputSchema = z.object({
  slug: slugSchema,
  postId: idSchema,
  voted: z.boolean(),
});

export async function setVoteAction(input: {
  slug: string;
  postId: string;
  voted: boolean;
}): Promise<VoteResult> {
  const parsed = voteInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    const result = await setVote(ctx, parsed.data.postId, parsed.data.voted);
    refresh(ctx.workspaceSlug, parsed.data.postId);
    return result;
  } catch (e) {
    return { error: getErrorMessage(e) };
  }
}

// ---------- Komentar ----------

export async function createCommentAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const slug = slugSchema.safeParse(formData.get("slug"));
  const postId = idSchema.safeParse(formData.get("postId"));
  if (!slug.success || !postId.success) return { error: "Invalid request" };

  const body = String(formData.get("body") ?? "");

  const ctx = await requireWorkspace(slug.data);

  try {
    await createComment(ctx, postId.data, { body });
  } catch (e) {
    return { error: getErrorMessage(e), values: { title: "", body } };
  }

  refresh(ctx.workspaceSlug, postId.data);
  return { success: true };
}

const deleteCommentInputSchema = z.object({
  slug: slugSchema,
  postId: idSchema,
  commentId: idSchema,
});

export async function deleteCommentAction(input: {
  slug: string;
  postId: string;
  commentId: string;
}): Promise<ActionResult> {
  const parsed = deleteCommentInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await deleteComment(ctx, parsed.data.commentId);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  refresh(ctx.workspaceSlug, parsed.data.postId);
  return {};
}