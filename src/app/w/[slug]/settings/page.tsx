import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { env } from "@/env";
import { can } from "@/server/permissions";
import { getWorkspaceSettings } from "@/server/settings";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";
import { PublicToggle } from "@/features/settings/public-toggle";

type Props = { params: Promise<{ slug: string }> };

async function SettingsContent({ params }: Props) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();

  // Anggota biasa: halaman ini seolah tidak ada
  if (!can(ctx.role, "workspace:update")) notFound();

  const settings = await getWorkspaceSettings(ctx);

  const roadmapUrl = `${env.BETTER_AUTH_URL}/r/${ctx.workspaceSlug}`;
  const changelogUrl = `${roadmapUrl}/changelog`;

  return (
    <WorkspaceShell ctx={ctx} userEmail={user.email}>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage how {ctx.workspaceName} appears to the outside world.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Public pages</CardTitle>
          <CardDescription>
            Share a read-only roadmap and changelog with anyone, no login
            needed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <PublicToggle
            slug={ctx.workspaceSlug}
            initialPublic={settings.isPublic}
          />

          <div className="space-y-2 rounded-lg bg-muted/60 p-4 text-sm">
            <p className="font-medium">What becomes public</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>
                Titles and vote counts of posts marked Planned, In progress, or
                Completed (except posts you hide).
              </li>
              <li>Changelog entries you have published.</li>
            </ul>
            <p className="font-medium">What never becomes public</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>
                Post descriptions, comments, author names, and member emails.
              </li>
              <li>Drafts, and posts that are Open or Closed.</li>
            </ul>
          </div>

          {settings.isPublic && (
            <div className="space-y-2 text-sm">
              <p className="font-medium">Your public links</p>
              <ul className="space-y-1">
                <li>
                  <a
                    href={roadmapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all underline underline-offset-4 hover:text-brand-pink"
                  >
                    {roadmapUrl}
                  </a>
                </li>
                <li>
                  <a
                    href={changelogUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all underline underline-offset-4 hover:text-brand-pink"
                  >
                    {changelogUrl}
                  </a>
                </li>
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </WorkspaceShell>
  );
}

export default function SettingsPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <SettingsContent params={params} />
    </Suspense>
  );
}