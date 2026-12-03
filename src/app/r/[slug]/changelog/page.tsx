import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { getPublicWorkspace, listPublicChangelog } from "@/server/public";

type Props = { params: Promise<{ slug: string }> };

function formatDate(date: Date | null) {
  if (!date) return "";
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

async function ChangelogContent({ params }: Props) {
  const { slug } = await params;

  const ws = await getPublicWorkspace(slug);
  if (!ws) notFound();

  const entries = await listPublicChangelog(ws);

  return (
    <PublicShell name={ws.name} slug={ws.slug} active="changelog">
      {entries.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
          No updates published yet.
        </p>
      ) : (
        <div className="space-y-6">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="space-y-2 rounded-lg border bg-background p-6"
            >
              {entry.publishedAt && (
                <time
                  dateTime={entry.publishedAt.toISOString()}
                  className="text-sm text-muted-foreground"
                >
                  {formatDate(entry.publishedAt)}
                </time>
              )}
              <h2 className="text-xl font-semibold tracking-tight">
                {entry.title}
              </h2>
              {/* Dirender sebagai teks biasa (React meng-escape), jadi HTML/script tidak dieksekusi */}
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                {entry.body}
              </p>
            </article>
          ))}
        </div>
      )}
    </PublicShell>
  );
}

export default function PublicChangelogPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <ChangelogContent params={params} />
    </Suspense>
  );
}