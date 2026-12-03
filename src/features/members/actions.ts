"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/env";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/html";
import {
  acceptInvitation,
  createInvitation,
  removeMember,
  revokeInvitation,
  updateMemberRole,
} from "@/server/members";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";
import type { InviteState } from "./types";
import { getErrorMessage } from "@/server/error";

type ActionResult = { error?: string };

const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/);
const roleSchema = z.enum(["admin", "member"], "Choose a valid role");

// Server action = endpoint publik. Di setiap action: validasi input (Zod),
// lalu requireWorkspace (cek sesi + keanggotaan) SEBELUM menyentuh data.

const inviteSchema = z.object({
  slug: slugSchema,
  email: z.email("Enter a valid email address").max(254),
  role: roleSchema,
});

export async function inviteMemberAction(
  _prev: InviteState,
  formData: FormData
): Promise<InviteState> {
  const parsed = inviteSchema.safeParse({
    slug: formData.get("slug"),
    email: String(formData.get("email") ?? "").trim(),
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const ctx = await requireWorkspace(parsed.data.slug);
  const inviter = await requireUser();

  try {
    const { token, email } = await createInvitation(ctx, {
      email: parsed.data.email,
      role: parsed.data.role,
    });

    const link = `${env.BETTER_AUTH_URL}/invite/${token}`;

    // Tidak di-await supaya respons tidak melambat karena pengiriman email.
    void sendEmail({
      to: email,
      subject: `${inviter.name} invited you to ${ctx.workspaceName} on FeedbackHub`,
      html: `
        <p>${escapeHtml(inviter.name)} invited you to join
        <strong>${escapeHtml(ctx.workspaceName)}</strong> on FeedbackHub
        as ${parsed.data.role}.</p>
        <p><a href="${link}">Accept invitation</a></p>
        <p>This link expires in 7 days. If you weren't expecting this, you can ignore this email.</p>
      `,
    });

    revalidatePath(`/w/${ctx.workspaceSlug}/members`);

    return {
      success: `Invitation sent to ${email}`,
      // Hanya di development: sandbox Resend cuma bisa mengirim ke email akunmu sendiri.
      devLink: env.NODE_ENV === "production" ? undefined : link,
    };
  } catch (e) {
    return { error: getErrorMessage(e) };
  }
}

const updateRoleSchema = z.object({
  slug: slugSchema,
  membershipId: z.uuid(),
  role: roleSchema,
});

export async function updateMemberRoleAction(input: {
  slug: string;
  membershipId: string;
  role: "admin" | "member";
}): Promise<ActionResult> {
  const parsed = updateRoleSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await updateMemberRole(ctx, parsed.data.membershipId, parsed.data.role);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  revalidatePath(`/w/${ctx.workspaceSlug}/members`);
  return {};
}

const removeSchema = z.object({
  slug: slugSchema,
  membershipId: z.uuid(),
});

export async function removeMemberAction(input: {
  slug: string;
  membershipId: string;
}): Promise<ActionResult> {
  const parsed = removeSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await removeMember(ctx, parsed.data.membershipId);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  revalidatePath(`/w/${ctx.workspaceSlug}/members`);
  return {};
}

const revokeSchema = z.object({
  slug: slugSchema,
  invitationId: z.uuid(),
});

export async function revokeInvitationAction(input: {
  slug: string;
  invitationId: string;
}): Promise<ActionResult> {
  const parsed = revokeSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const ctx = await requireWorkspace(parsed.data.slug);

  try {
    await revokeInvitation(ctx, parsed.data.invitationId);
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  revalidatePath(`/w/${ctx.workspaceSlug}/members`);
  return {};
}

export async function acceptInvitationAction(
  token: string
): Promise<ActionResult> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return { error: "This invitation is invalid or has expired" };
  }

  const user = await requireUser();

  let result: Awaited<ReturnType<typeof acceptInvitation>>;
  try {
    result = await acceptInvitation(
      { id: user.id, email: user.email },
      parsed.data
    );
  } catch (e) {
    return { error: getErrorMessage(e) };
  }

  // redirect() sengaja di luar try/catch (redirect bekerja dengan melempar error khusus)
  redirect(`/w/${result.slug}`);
}