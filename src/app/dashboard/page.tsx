import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateWorkspaceForm } from "@/features/workspaces/create-workspace-form";
import { requireUser } from "@/server/session";
import { listUserWorkspaces } from "@/server/workspaces";

async function DashboardContent() {
  const user = await requireUser();
  const list = await listUserWorkspaces(user.id);

  return (
    <div className="min-h-screen bg-muted/40">
      <AppHeader userEmail={user.email} />

      <main className="mx-auto max-w-5xl space-y-10 px-6 py-10">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">
            Hi, {user.name}
          </h1>
          <p className="text-muted-foreground">
            Pick a workspace or create a new one.
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Your workspaces</h2>

          {list.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                You don&apos;t have any workspace yet. Create your first one
                below.
              </CardContent>
            </Card>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((w) => (
                <li key={w.id}>
                  <Link href={`/w/${w.slug}`} className="group block">
                    <Card className="transition-all group-hover:-translate-y-0.5 group-hover:border-brand-pink group-hover:shadow-md">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="truncate">{w.name}</CardTitle>
                          <Badge variant="secondary" className="capitalize">
                            {w.role}
                          </Badge>
                        </div>
                        <CardDescription className="flex items-center gap-1">
                          Open workspace
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="max-w-md">
          <Card>
            <CardHeader>
              <CardTitle>Create a new workspace</CardTitle>
              <CardDescription>
                A workspace holds your boards, roadmap, and team.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CreateWorkspaceForm />
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <DashboardContent />
    </Suspense>
  );
}