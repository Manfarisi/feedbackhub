import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { invitations, memberships, user, workspaces } from "@/db/schema";
import type { WorkspaceRole } from "@/db/schema";
import {
  acceptInvitation,
  createInvitation,
  hashToken,
  removeMember,
  revokeInvitation,
  updateMemberRole,
} from "@/server/members";
import type { WorkspaceContext } from "@/server/tenant";
import { createWorkspace } from "@/server/workspaces";
import { ForbiddenError } from "@/server/error";

type TestUser = { id: string; email: string };
type Ws = { id: string; name: string; slug: string };

const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];

async function makeUser(label: string): Promise<TestUser> {
  const id = randomUUID();
  const email = `${label}-${id}@test.local`;
  await db.insert(user).values({
    id,
    name: `Test ${label}`,
    email,
    emailVerified: true,
  });
  createdUserIds.push(id);
  return { id, email };
}

async function makeWorkspace(ownerId: string, name: string): Promise<Ws> {
  const ws = await createWorkspace(ownerId, name);
  createdWorkspaceIds.push(ws.id);
  return ws;
}

async function freshMember(ws: Ws, role: WorkspaceRole) {
  const u = await makeUser(role);
  const [membership] = await db
    .insert(memberships)
    .values({ workspaceId: ws.id, userId: u.id, role })
    .returning();
  return { user: u, membership };
}

async function membershipOf(workspaceId: string, userId: string) {
  const [m] = await db
    .select()
    .from(memberships)
    .where(
      and(eq(memberships.workspaceId, workspaceId), eq(memberships.userId, userId))
    )
    .limit(1);
  return m;
}

async function pendingCount(workspaceId: string, email: string) {
  const rows = await db
    .select({ id: invitations.id })
    .from(invitations)
    .where(
      and(
        eq(invitations.workspaceId, workspaceId),
        eq(invitations.email, email),
        isNull(invitations.acceptedAt)
      )
    );
  return rows.length;
}

function ctxOf(ws: Ws, userId: string, role: WorkspaceRole): WorkspaceContext {
  return {
    userId,
    workspaceId: ws.id,
    workspaceName: ws.name,
    workspaceSlug: ws.slug,
    role,
  };
}

describe("RBAC dan undangan", () => {
  let alice: TestUser; // owner wsA
  let carol: TestUser; // admin wsA
  let dave: TestUser; // member wsA
  let bob: TestUser; // owner wsB
  let wsA: Ws;
  let wsB: Ws;

  const owner = () => ctxOf(wsA, alice.id, "owner");
  const admin = () => ctxOf(wsA, carol.id, "admin");
  const member = () => ctxOf(wsA, dave.id, "member");

  beforeAll(async () => {
    alice = await makeUser("alice");
    carol = await makeUser("carol");
    dave = await makeUser("dave");
    bob = await makeUser("bob");

    wsA = await makeWorkspace(alice.id, "Workspace A");
    wsB = await makeWorkspace(bob.id, "Workspace B");

    await db.insert(memberships).values([
      { workspaceId: wsA.id, userId: carol.id, role: "admin" },
      { workspaceId: wsA.id, userId: dave.id, role: "member" },
    ]);
  });

  afterAll(async () => {
    // Hapus workspace dulu (membership & invitation ikut terhapus lewat cascade), baru user
    if (createdWorkspaceIds.length > 0) {
      await db
        .delete(workspaces)
        .where(inArray(workspaces.id, createdWorkspaceIds));
    }
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
  });

  // ---------- Mengundang ----------

  it("member tidak boleh mengundang siapa pun", async () => {
    await expect(
      createInvitation(member(), {
        email: `${randomUUID()}@test.local`,
        role: "member",
      })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("admin boleh mengundang member, tapi tidak boleh mengundang admin", async () => {
    await expect(
      createInvitation(admin(), {
        email: `${randomUUID()}@test.local`,
        role: "member",
      })
    ).resolves.toBeDefined();

    await expect(
      createInvitation(admin(), {
        email: `${randomUUID()}@test.local`,
        role: "admin",
      })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("owner boleh mengundang admin", async () => {
    await expect(
      createInvitation(owner(), {
        email: `${randomUUID()}@test.local`,
        role: "admin",
      })
    ).resolves.toBeDefined();
  });

  it("role owner tidak bisa diberikan lewat undangan", async () => {
    await expect(
      createInvitation(owner(), {
        email: `${randomUUID()}@test.local`,
        role: "owner" as never,
      })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("tidak bisa mengundang orang yang sudah jadi anggota", async () => {
    await expect(
      createInvitation(owner(), { email: dave.email, role: "member" })
    ).rejects.toThrow("already a member");
  });

  it("mengundang ulang email yang sama menggantikan undangan lama", async () => {
    const invitee = await makeUser("invitee");

    const first = await createInvitation(owner(), {
      email: invitee.email,
      role: "member",
    });
    const second = await createInvitation(owner(), {
      email: invitee.email,
      role: "member",
    });

    expect(first.token).not.toBe(second.token);
    expect(await pendingCount(wsA.id, invitee.email)).toBe(1);

    await expect(acceptInvitation(invitee, first.token)).rejects.toThrow(
      "invalid or has expired"
    );
    await expect(acceptInvitation(invitee, second.token)).resolves.toEqual({
      slug: wsA.slug,
    });
  });

  // ---------- Menerima undangan ----------

  it("menerima undangan membuat membership dengan role dari undangan, dan token sekali pakai", async () => {
    const invitee = await makeUser("accept");
    const { token } = await createInvitation(owner(), {
      email: invitee.email,
      role: "admin",
    });

    const result = await acceptInvitation(invitee, token);
    expect(result.slug).toBe(wsA.slug);

    const m = await membershipOf(wsA.id, invitee.id);
    expect(m?.role).toBe("admin");

    await expect(acceptInvitation(invitee, token)).rejects.toThrow(
      "invalid or has expired"
    );
  });

  it("email pada undangan tidak sensitif huruf besar-kecil", async () => {
    const invitee = await makeUser("case");
    const { token } = await createInvitation(owner(), {
      email: invitee.email.toUpperCase(),
      role: "member",
    });

    await expect(acceptInvitation(invitee, token)).resolves.toEqual({
      slug: wsA.slug,
    });
  });

  it("undangan tidak bisa dipakai oleh akun dengan email berbeda", async () => {
    const invitee = await makeUser("target");
    const stranger = await makeUser("stranger");
    const { token } = await createInvitation(owner(), {
      email: invitee.email,
      role: "member",
    });

    await expect(acceptInvitation(stranger, token)).rejects.toThrow(
      "different email"
    );

    expect(await membershipOf(wsA.id, stranger.id)).toBeUndefined();
    expect(await pendingCount(wsA.id, invitee.email)).toBe(1);
  });

  it("undangan kedaluwarsa ditolak", async () => {
    const invitee = await makeUser("expired");
    const token = `expired-token-${randomUUID()}`;

    await db.insert(invitations).values({
      workspaceId: wsA.id,
      email: invitee.email,
      role: "member",
      tokenHash: hashToken(token),
      invitedBy: alice.id,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(acceptInvitation(invitee, token)).rejects.toThrow(
      "invalid or has expired"
    );
    expect(await membershipOf(wsA.id, invitee.id)).toBeUndefined();
  });

  it("token dengan format aneh ditolak", async () => {
    const invitee = await makeUser("weird");
    await expect(acceptInvitation(invitee, "abc")).rejects.toThrow(
      "invalid or has expired"
    );
    await expect(
      acceptInvitation(invitee, "'; drop table invitations; --")
    ).rejects.toThrow("invalid or has expired");
  });

  // ---------- Mencabut undangan ----------

  it("lintas tenant: admin workspace lain tidak bisa mencabut undangan workspace ini", async () => {
    const { token } = await createInvitation(owner(), {
      email: `${randomUUID()}@test.local`,
      role: "member",
    });
    const [inv] = await db
      .select()
      .from(invitations)
      .where(eq(invitations.tokenHash, hashToken(token)));

    await expect(
      revokeInvitation(ctxOf(wsB, bob.id, "owner"), inv.id)
    ).rejects.toThrow("Invitation not found");

    const [still] = await db
      .select()
      .from(invitations)
      .where(eq(invitations.id, inv.id));
    expect(still).toBeDefined();

    await revokeInvitation(owner(), inv.id);
    const after = await db
      .select()
      .from(invitations)
      .where(eq(invitations.id, inv.id));
    expect(after).toHaveLength(0);
  });

  it("admin tidak bisa mencabut undangan untuk admin", async () => {
    const { token } = await createInvitation(owner(), {
      email: `${randomUUID()}@test.local`,
      role: "admin",
    });
    const [inv] = await db
      .select()
      .from(invitations)
      .where(eq(invitations.tokenHash, hashToken(token)));

    await expect(revokeInvitation(admin(), inv.id)).rejects.toBeInstanceOf(
      ForbiddenError
    );
  });

  // ---------- Menghapus anggota ----------

  it("lintas tenant: owner workspace lain tidak bisa menghapus anggota workspace ini", async () => {
    const daveMembership = await membershipOf(wsA.id, dave.id);

    await expect(
      removeMember(ctxOf(wsB, bob.id, "owner"), daveMembership.id)
    ).rejects.toThrow("Member not found");

    expect(await membershipOf(wsA.id, dave.id)).toBeDefined();
  });

  it("admin boleh menghapus member, tapi tidak admin lain maupun owner", async () => {
    const otherAdmin = await freshMember(wsA, "admin");
    const victim = await freshMember(wsA, "member");
    const aliceMembership = await membershipOf(wsA.id, alice.id);

    await expect(
      removeMember(admin(), otherAdmin.membership.id)
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      removeMember(admin(), aliceMembership.id)
    ).rejects.toBeInstanceOf(ForbiddenError);

    await removeMember(admin(), victim.membership.id);
    expect(await membershipOf(wsA.id, victim.user.id)).toBeUndefined();
  });

  it("owner boleh menghapus admin", async () => {
    const target = await freshMember(wsA, "admin");

    await removeMember(owner(), target.membership.id);
    expect(await membershipOf(wsA.id, target.user.id)).toBeUndefined();
  });

  it("tidak ada yang bisa menghapus dirinya sendiri", async () => {
    const carolMembership = await membershipOf(wsA.id, carol.id);
    const aliceMembership = await membershipOf(wsA.id, alice.id);

    await expect(removeMember(admin(), carolMembership.id)).rejects.toThrow(
      "can't remove yourself"
    );
    await expect(removeMember(owner(), aliceMembership.id)).rejects.toThrow(
      "can't remove yourself"
    );
  });

  it("member biasa tidak boleh menghapus siapa pun", async () => {
    const target = await freshMember(wsA, "member");

    await expect(
      removeMember(member(), target.membership.id)
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  // ---------- Mengubah role ----------

  it("hanya owner yang boleh mengubah role", async () => {
    const target = await freshMember(wsA, "member");

    await expect(
      updateMemberRole(admin(), target.membership.id, "admin")
    ).rejects.toBeInstanceOf(ForbiddenError);

    await updateMemberRole(owner(), target.membership.id, "admin");
    expect((await membershipOf(wsA.id, target.user.id))?.role).toBe("admin");
  });

  it("role owner tidak bisa diubah", async () => {
    const aliceMembership = await membershipOf(wsA.id, alice.id);

    await expect(
      updateMemberRole(owner(), aliceMembership.id, "member")
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect((await membershipOf(wsA.id, alice.id))?.role).toBe("owner");
  });

  it("role owner tidak bisa diberikan lewat updateMemberRole", async () => {
    const target = await freshMember(wsA, "member");

    await expect(
      updateMemberRole(owner(), target.membership.id, "owner" as never)
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect((await membershipOf(wsA.id, target.user.id))?.role).toBe("member");
  });

  it("lintas tenant: owner workspace lain tidak bisa mengubah role di workspace ini", async () => {
    const daveMembership = await membershipOf(wsA.id, dave.id);

    await expect(
      updateMemberRole(ctxOf(wsB, bob.id, "owner"), daveMembership.id, "admin")
    ).rejects.toThrow("Member not found");

    expect((await membershipOf(wsA.id, dave.id))?.role).toBe("member");
  });
});