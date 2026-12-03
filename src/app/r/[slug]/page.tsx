import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ChevronUp } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { StatusBadge } from "@/features/feedback/status-badge";
import {
  PUBLIC_ROADMAP_STATUSES,
  getPublicWorkspace,
  listPublicRoadmap,
} from "@/server/public";

type Props = { params: Promise<{ slug: string }> };

async function RoadmapContent({ params }: Props) {
  const { slug } = await params;

  // Tidak ada sesi di sini: pengunjung anonim.
  // Workspace yang tidak ada dan yang privat sama-sama 404.
  const ws = await getPublicWorkspace(slug);
  if (!ws) notFound();

  const posts = await listPublicRoadmap(ws);

  return (
    <PublicShell name={ws.name} slug={ws.slug} active="roadmap">
      <div className="grid gap-6 md:grid-cols-3">
        {PUBLIC_ROADMAP_STATUSES.map((status) => {
          const items = posts.filter((p) => p.status === status);

          return (
            <section key={status} className="space-y-3">
              <div className="flex items-center justify-between">
                <StatusBadge status={status} />
                <span className="text-sm text-muted-foreground">
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <p className="rounded-lg border border-dashed bg-background p-4 text-sm text-muted-foreground">
                  Nothing here yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {items.map((p, i) => (
                    <li
                      key={`${p.title}-${i}`}
                      className="flex items-start justify-between gap-3 rounded-lg border bg-background p-3 text-sm"
                    >
                      <span className="min-w-0 break-words">{p.title}</span>
                      <span
                        className="inline-flex shrink-0 items-center gap-0.5 text-muted-foreground"
                        aria-label={`${p.voteCount} votes`}
                      >
                        <ChevronUp className="size-4" aria-hidden />
                        {p.voteCount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </PublicShell>
  );
}

export default function PublicRoadmapPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <RoadmapContent params={params} />
    </Suspense>
  );
}