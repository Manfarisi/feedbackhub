import { ChevronRight } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import { WorkspaceNav } from "@/components/workspace-nav";
import { can } from "@/server/permissions";
import type { WorkspaceContext } from "@/server/tenant";

type WorkspaceShellProps = {
  ctx: WorkspaceContext;
  userEmail: string;
  children: React.ReactNode;
};

export function WorkspaceShell({
  ctx,
  userEmail,
  children,
}: WorkspaceShellProps) {
  return (
    <div className="min-h-screen bg-muted/40">
      <AppHeader userEmail={userEmail}>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        <span className="truncate font-medium">{ctx.workspaceName}</span>
        <Badge variant="secondary" className="capitalize">
          {ctx.role}
        </Badge>
      </AppHeader>
      <WorkspaceNav
        slug={ctx.workspaceSlug}
        canManage={can(ctx.role, "workspace:update")}
      />
      <main className="mx-auto max-w-5xl space-y-8 px-6 py-10">{children}</main>
    </div>
  );
}