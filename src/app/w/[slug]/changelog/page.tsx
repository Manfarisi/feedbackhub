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
import { EntryActions } from "@/features/changelog/entry-actions";
import { NewEntryForm } from "@/features/changelog/new-entry-form";
import { listEntries } from "@/server/changelog";
import { can } from "@/server/permissions";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";

type Props = { params: Promise<{ slug: string }> };

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function ChangelogContent({ params }: Props) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();

  // Anggota biasa hanya mendapat entri yang sudah terbit (diatur di lapisan data)
  const entries = await listEntries(ctx);
  const canManage = can(ctx.role, "changelog:manage");

  return (
    <WorkspaceShell ctx={ctx} userEmail={user.email}>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Changelog</h1>
        <p className="text-muted-foreground">
          Tell your users what&apos;s new. Published entries show on your public
          changelog when public pages are enabled in Settings.
        </p>
      </div>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>New entry</CardTitle>
            <CardDescription>
              Entries are saved as drafts until you publish them.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NewEntryForm slug={ctx.workspaceSlug} />
          </CardContent>
        </Card>
      )}

      {entries.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No entries yet.
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-4">
          {entries.map((entry) => (
            <li key={entry.id}>
              <Card>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{entry.title}</h2>
                    {entry.publishedAt ? (
                      <span className="text-sm text-muted-foreground">
                        Published {formatDate(entry.publishedAt)}
                      </span>
                    ) : (
                      <Badge variant="secondary">Draft</Badge>
                    )}
                  </div>

                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {entry.body}
                  </p>

                  {canManage && (
                    <div className="border-t pt-3">
                      <EntryActions
                        slug={ctx.workspaceSlug}
                        entryId={entry.id}
                        title={entry.title}
                        body={entry.body}
                        published={entry.publishedAt !== null}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </WorkspaceShell>
  );
}

export default function ChangelogPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <ChangelogContent params={params} />
    </Suspense>
  );
}