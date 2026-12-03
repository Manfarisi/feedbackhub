import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InvitationActions } from "@/features/members/invitation-actions";
import { InviteForm } from "@/features/members/invite-form";
import { MemberActions } from "@/features/members/member-actions";
import { listMembers, listPendingInvitations } from "@/server/members";
import { can, canInviteRole, canRemoveMember } from "@/server/permissions";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";

type Props = { params: Promise<{ slug: string }> };

async function MembersContent({ params }: Props) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();

  const [members, pending] = await Promise.all([
    listMembers(ctx),
    listPendingInvitations(ctx),
  ]);

  const canInvite = can(ctx.role, "members:invite");

  return (
    <WorkspaceShell ctx={ctx} userEmail={user.email}>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Members</h1>
        <p className="text-muted-foreground">
          People who have access to this workspace.
        </p>
      </div>

      {canInvite && (
        <Card>
          <CardHeader>
            <CardTitle>Invite a teammate</CardTitle>
            <CardDescription>
              They&apos;ll get an email with a link to join. Links expire in 7
              days.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InviteForm
              slug={ctx.workspaceSlug}
              canInviteAdmin={canInviteRole(ctx.role, "admin")}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Team ({members.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {members.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold">
                    {m.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {m.name}
                      {m.userId === ctx.userId && (
                        <span className="text-muted-foreground"> (you)</span>
                      )}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {m.email}
                    </p>
                  </div>
                </div>

                <MemberActions
                  slug={ctx.workspaceSlug}
                  membershipId={m.id}
                  role={m.role}
                  canChangeRole={
                    can(ctx.role, "members:update_role") && m.role !== "owner"
                  }
                  canRemove={
                    m.userId !== ctx.userId &&
                    can(ctx.role, "members:remove") &&
                    canRemoveMember(ctx.role, m.role)
                  }
                />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {canInvite && pending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending invitations ({pending.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {pending.map((inv) => (
                <li
                  key={inv.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{inv.email}</p>
                    <p className="text-sm text-muted-foreground">
                      Expires{" "}
                      {inv.expiresAt.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {inv.role}
                    </Badge>
                    {canInviteRole(ctx.role, inv.role) && (
                      <InvitationActions
                        slug={ctx.workspaceSlug}
                        invitationId={inv.id}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </WorkspaceShell>
  );
}

export default function MembersPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <MembersContent params={params} />
    </Suspense>
  );
}