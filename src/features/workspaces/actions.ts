"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/server/session";
import { createWorkspace } from "@/server/workspaces";

const createSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama workspace minimal 2 karakter")
    .max(60, "Nama workspace maksimal 60 karakter"),
});

export async function createWorkspaceAction(
  _prev: { error?: string },
  formData: FormData
): Promise<{ error?: string }> {
  // Server action = endpoint publik. Selalu cek sesi & validasi ulang di sini.
  const user = await requireUser();

  const parsed = createSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const workspace = await createWorkspace(user.id, parsed.data.name);
  redirect(`/w/${workspace.slug}`);
}