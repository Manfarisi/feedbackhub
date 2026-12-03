import { Suspense } from "react";
import { ChevronRight, Inbox } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireWorkspace } from "@/server/tenant";
import { requireUser } from "@/server/session";

type Props = { params: Promise<{ slug: string }> };

async function WorkspaceContent({ params }: Props) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-muted/40">
      <AppHeader userEmail={user.email}>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        <span className="truncate font-medium">{ctx.workspaceName}</span>
        <Badge variant="secondary" className="capitalize">
          {ctx.role}
        </Badge>
      </AppHeader>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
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
              Your feedback board will live here. We&apos;ll build it in the
              next phases.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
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