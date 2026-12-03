import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { invitations, memberships, user, workspaces } from "@/db/schema";
import type { WorkspaceRole } from "@/db/schema";
import { AppError, ForbiddenError } from "./error";
import {
  assertCan,
  can,
  canInviteRole,
  canRemoveMember,
} from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";

export type AssignableRole = Exclude<WorkspaceRole, "owner">;

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,100}$/;
const INVALID_INVITATION = "This invitation is invalid or has expired";

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// ---------- Anggota ----------

export async function listMembers(ctx: WorkspaceContext) {
  return db
    .select({
      id: memberships.id,
      userId: memberships.userId,
      name: user.name,
      email: user.email,
      role: memberships.role,
      joinedAt: memberships.createdAt,
    })
    .from(memberships)
    .innerJoin(user, eq(memberships.userId, user.id))
    .where(eq(memberships.workspaceId, ctx.workspaceId))
    .orderBy(asc(memberships.createdAt));
}

// Mengambil membership target, SELALU dibatasi workspace milik ctx.
// membershipId dari client tidak dipercaya.
async function findTarget(ctx: WorkspaceContext, membershipId: string) {
  const [target] = await db
    .select({
      id: memberships.id,
      userId: memberships.userId,
      role: memberships.role,
    })
    .from(memberships)
    .where(
      and(
        eq(memberships.id, membershipId),
        eq(memberships.workspaceId, ctx.workspaceId)
      )
    )
    .limit(1);

  if (!target) throw new AppError("Member not found");
  return target;
}

export async function updateMemberRole(
  ctx: WorkspaceContext,
  membershipId: string,
  role: AssignableRole
) {
  assertCan(ctx.role, "members:update_role");

  // Jaga-jaga di runtime, karena tipe TypeScript hilang saat dijalankan
  if (role !== "admin" && role !== "member") throw new ForbiddenError();

  const target = await findTarget(ctx, membershipId);
  if (target.role === "owner") throw new ForbiddenError();

  await db
    .update(memberships)
    .set({ role })
    .where(
      and(
        eq(memberships.id, target.id),
        eq(memberships.workspaceId, ctx.workspaceId)
      )
    );
}

export async function removeMember(ctx: WorkspaceContext, membershipId: string) {
  assertCan(ctx.role, "members:remove");

  const target = await findTarget(ctx, membershipId);

  if (target.userId === ctx.userId) {
    throw new AppError("You can't remove yourself from the workspace");
  }
  if (!canRemoveMember(ctx.role, target.role)) throw new ForbiddenError();

  await db
    .delete(memberships)
    .where(
      and(
        eq(memberships.id, target.id),
        eq(memberships.workspaceId, ctx.workspaceId)
      )
    );
}

// ---------- Undangan ----------

export async function listPendingInvitations(ctx: WorkspaceContext) {
  // Member biasa tidak perlu melihat daftar undangan
  if (!can(ctx.role, "members:invite")) return [];

  return db
    .select({
      id: invitations.id,
      email: invitations.email,
      role: invitations.role,
      expiresAt: invitations.expiresAt,
      createdAt: invitations.createdAt,
    })
    .from(invitations)
    .where(
      and(
        eq(invitations.workspaceId, ctx.workspaceId),
        isNull(invitations.acceptedAt),
        gt(invitations.expiresAt, new Date())
      )
    )
    .orderBy(asc(invitations.createdAt));
}

export async function createInvitation(
  ctx: WorkspaceContext,
  input: { email: string; role: AssignableRole }
) {
  if (!canInviteRole(ctx.role, input.role)) throw new ForbiddenError();

  const email = input.email.trim().toLowerCase();

  const [existing] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .innerJoin(user, eq(memberships.userId, user.id))
    .where(
      and(
        eq(memberships.workspaceId, ctx.workspaceId),
        sql`lower(${user.email}) = ${email}`
      )
    )
    .limit(1);

  if (existing) {
    throw new AppError("This person is already a member of the workspace");
  }

  // Token acak 256-bit. Token asli hanya dikembalikan SEKALI (untuk dikirim ke email);
  // di database hanya hash-nya.
  const token = randomBytes(32).toString("base64url");

  await db.transaction(async (tx) => {
    // Mengundang ulang email yang sama menggantikan undangan pending sebelumnya
    await tx
      .delete(invitations)
      .where(
        and(
          eq(invitations.workspaceId, ctx.workspaceId),
          eq(invitations.email, email),
          isNull(invitations.acceptedAt)
        )
      );

    await tx.insert(invitations).values({
      workspaceId: ctx.workspaceId,
      email,
      role: input.role,
      tokenHash: hashToken(token),
      invitedBy: ctx.userId,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });
  });

  return { token, email };
}

export async function revokeInvitation(
  ctx: WorkspaceContext,
  invitationId: string
) {
  assertCan(ctx.role, "members:invite");

  const [inv] = await db
    .select({ id: invitations.id, role: invitations.role })
    .from(invitations)
    .where(
      and(
        eq(invitations.id, invitationId),
        eq(invitations.workspaceId, ctx.workspaceId),
        isNull(invitations.acceptedAt)
      )
    )
    .limit(1);

  if (!inv) throw new AppError("Invitation not found");
  if (!canInviteRole(ctx.role, inv.role)) throw new ForbiddenError();

  await db
    .delete(invitations)
    .where(
      and(
        eq(invitations.id, inv.id),
        eq(invitations.workspaceId, ctx.workspaceId)
      )
    );
}

// Data untuk halaman "Accept invitation". Pemegang token = pemegang rahasia,
// jadi boleh melihat nama workspace dan email yang diundang.
export async function getInvitationPreview(token: string) {
  if (!TOKEN_PATTERN.test(token)) return null;

  const [row] = await db
    .select({
      email: invitations.email,
      role: invitations.role,
      workspaceName: workspaces.name,
    })
    .from(invitations)
    .innerJoin(workspaces, eq(invitations.workspaceId, workspaces.id))
    .where(
      and(
        eq(invitations.tokenHash, hashToken(token)),
        isNull(invitations.acceptedAt),
        gt(invitations.expiresAt, new Date())
      )
    )
    .limit(1);

  return row ?? null;
}

export async function acceptInvitation(
  account: { id: string; email: string },
  token: string
) {
  if (!TOKEN_PATTERN.test(token)) throw new AppError(INVALID_INVITATION);

  const tokenHash = hashToken(token);

  return db.transaction(async (tx) => {
    const [inv] = await tx
      .select({
        id: invitations.id,
        workspaceId: invitations.workspaceId,
        email: invitations.email,
        role: invitations.role,
        slug: workspaces.slug,
      })
      .from(invitations)
      .innerJoin(workspaces, eq(invitations.workspaceId, workspaces.id))
      .where(
        and(
          eq(invitations.tokenHash, tokenHash),
          isNull(invitations.acceptedAt),
          gt(invitations.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!inv) throw new AppError(INVALID_INVITATION);

    // Undangan terikat ke email: link yang diteruskan ke orang lain tidak berguna
    if (inv.email !== account.email.trim().toLowerCase()) {
      throw new AppError("This invitation was sent to a different email address");
    }

    // "Klaim" undangan secara atomik: kalau dua request datang bersamaan,
    // hanya satu yang berhasil mengubah acceptedAt dari NULL.
    const claimed = await tx
      .update(invitations)
      .set({ acceptedAt: new Date() })
      .where(and(eq(invitations.id, inv.id), isNull(invitations.acceptedAt)))
      .returning({ id: invitations.id });

    if (claimed.length === 0) throw new AppError(INVALID_INVITATION);

    await tx
      .insert(memberships)
      .values({
        workspaceId: inv.workspaceId,
        userId: account.id,
        role: inv.role,
      })
      .onConflictDoNothing();

    return { slug: inv.slug };
  });
}