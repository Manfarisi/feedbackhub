import type { WorkspaceRole } from "@/db/schema";
import { ForbiddenError } from "./error";

export type Permission =
  | "members:invite"
  | "members:remove"
  | "members:update_role"
  | "workspace:update";

const rolePermissions: Record<WorkspaceRole, readonly Permission[]> = {
  owner: [
    "members:invite",
    "members:remove",
    "members:update_role",
    "workspace:update",
  ],
  admin: ["members:invite", "members:remove", "workspace:update"],
  member: [],
};

export function can(role: WorkspaceRole, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export function assertCan(role: WorkspaceRole, permission: Permission) {
  if (!can(role, permission)) throw new ForbiddenError();
}

// Aturan berbasis TARGET: mencegah privilege escalation.
// Role owner tidak pernah bisa diberikan lewat undangan.
// Admin hanya boleh mengundang member (hanya owner yang bisa mengundang admin).
export function canInviteRole(actor: WorkspaceRole, target: WorkspaceRole) {
  if (target === "owner") return false;
  if (target === "admin") return actor === "owner";
  return can(actor, "members:invite");
}

// Owner tidak bisa dihapus siapa pun. Admin hanya boleh menghapus member.
export function canRemoveMember(actor: WorkspaceRole, target: WorkspaceRole) {
  if (target === "owner") return false;
  if (actor === "owner") return true;
  if (actor === "admin") return target === "member";
  return false;
}