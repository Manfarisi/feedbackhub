import { Suspense } from "react";
import { Inbox } from "lucide-react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";

type Props = { params: Promise<{ slug: string }> };

async function WorkspaceContent({ params }: Props) {
  const { slug } = await params;
  // Setiap halaman memeriksa sendiri: jangan mengandalkan layout/shell untuk keamanan
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();

  return (
    <WorkspaceShell ctx={ctx} userEmail={user.email}>
      <h1 className="text-3xl font-semibold tracking-tight">
        {ctx.workspaceName}
      </h1>

      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-brand-navy">
            <Inbox className="size-6" aria-hidden />
          </span>
          <p className="font-medium">No feedback yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Your feedback board will live here. We&apos;ll build it in the next
            phases.
          </p>
        </CardContent>
      </Card>
    </WorkspaceShell>
  );
}

export default function WorkspacePage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <WorkspaceContent params={params} />
    </Suspense>
  );
}