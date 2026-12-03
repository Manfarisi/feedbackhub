"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/features/feedback/types";
import {
  createEntry,
  deleteEntry,
  setEntryPublished,
  updateEntry,
} from "@/server/changelog";
import { getErrorMessage } from "@/server/error";
import { requireWorkspace } from "@/server/tenant";

type ActionResult = { error?: string };

// Alur setiap action: validasi input, requireWorkspace (sesi + keanggotaan),
// panggil lapisan data (yang mengecek permission lagi), lalu revalidate.

const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
const idSchema = z.uuid();

function refresh(slug: string) {
  revalidatePath(`/w/${slug}/changelog`);
}

export async function createEntryAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const slug = slugSchema.safeParse(formData.get("slug"));
  if (!slug.success) return { error: "Invalid request" };

  const title = String(formData.get("title") ?? "");
  const body = String(formData.get("body") ?? "");

  const ctx = await requireWorkspace(slug.data);

  try {
    await createEntry(ctx, { title, body });
  } catch (e) {
    return { error: getErrorMessage(e), values: { title, body } };
  }

  refresh(ctx.workspaceSlug);
  return { success: true };
}

export async function updateEntryAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const slug = slugSchema.safeParse(formData.get("slug"));
  const entryId = idSchema.safeParse(formData.get("entryId"));
  if (!slug.success || !entryId.success) return { error: "Invalid request" };

  const title = String(formData.get("title") ?? "");
  const body = String(formData.get("body") ?? "");

  const ctx = await requireWorkspace(slug.data);

  try {
    await updateEntry(ctx, entryId.data, { title, body });
  } catch (e) {
    return { error: getErrorMessage(e), values: { title, body } };
  }

  refresh(ctx.workspaceSlug);
  return { success: true };
}

const publishInputSchema = z.object({
  slug: slugSchema,
  entryId: idSchema,
  published: z.boolean(),
});

export async function setEntryPublishedAction(input: {
  slug: string;
  entryId: string;
  published: boolean;
}): Promise<ActionResult> {
  const parsed = publishInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await setEntryPublished(ctx, parsed.data.entryId, parsed.data.published);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  refresh(ctx.workspaceSlug);
  return {};
}

const deleteInputSchema = z.object({ slug: slugSchema, entryId: idSchema });

export async function deleteEntryAction(input: {
  slug: string;
  entryId: string;
}): Promise<ActionResult> {
  const parsed = deleteInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await deleteEntry(ctx, parsed.data.entryId);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  refresh(ctx.workspaceSlug);
  return {};
}