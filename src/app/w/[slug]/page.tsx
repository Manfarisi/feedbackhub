import { Suspense } from "react";
import Link from "next/link";
import { Inbox, MessageSquare } from "lucide-react";
import { z } from "zod";
import { WorkspaceShell } from "@/components/workspace-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NewPostForm } from "@/features/feedback/new-post-form";
import { StatusBadge } from "@/features/feedback/status-badge";
import { VoteButton } from "@/features/feedback/vote-button";
import { feedbackStatuses, statusLabels } from "@/lib/feedback-status";
import { listPosts } from "@/server/feedback";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";
import { cn } from "cn";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const PAGE_SIZE = 20;

// Query string dari URL = input dari user, jadi divalidasi.
// Nilai yang aneh jatuh ke default (tidak pernah melempar error).
const searchSchema = z.object({
  status: z.enum(feedbackStatuses).optional().catch(undefined),
  sort: z.enum(["top", "new"]).catch("top"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

function buildHref(
  slug: string,
  q: { status?: string; sort?: string; page?: number }
) {
  const params = new URLSearchParams();
  if (q.status) params.set("status", q.status);
  if (q.sort && q.sort !== "top") params.set("sort", q.sort);
  if (q.page && q.page > 1) params.set("page", String(q.page));
  const qs = params.toString();
  return `/w/${slug}${qs ? `?${qs}` : ""}`;
}

function chipClass(active: boolean) {
  return cn(
    "rounded-full border px-3 py-1 text-sm transition-colors",
    active
      ? "border-brand-navy bg-brand-navy text-white"
      : "bg-background text-muted-foreground hover:text-foreground"
  );
}

async function BoardContent({ params, searchParams }: Props) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();
  const query = searchSchema.parse(await searchParams);

  // Ambil 1 baris lebih banyak untuk tahu apakah masih ada halaman berikutnya
  const rows = await listPosts(ctx, {
    status: query.status,
    sort: query.sort,
    limit: PAGE_SIZE + 1,
    offset: (query.page - 1) * PAGE_SIZE,
  });
  const hasNext = rows.length > PAGE_SIZE;
  const posts = rows.slice(0, PAGE_SIZE);

  return (
    <WorkspaceShell ctx={ctx} userEmail={user.email}>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Feedback</h1>
        <p className="text-muted-foreground">
          Share ideas, vote on what matters, and follow what gets built.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Share an idea</CardTitle>
          <CardDescription>
            Check the list below first, someone may have posted it already.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NewPostForm slug={ctx.workspaceSlug} />
        </CardContent>
      </Card>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link
              href={buildHref(slug, { sort: query.sort })}
              className={chipClass(!query.status)}
            >
              All
            </Link>
            {feedbackStatuses.map((s) => (
              <Link
                key={s}
                href={buildHref(slug, { status: s, sort: query.sort })}
                className={chipClass(query.status === s)}
              >
                {statusLabels[s]}
              </Link>
            ))}
          </div>

          <div className="flex gap-2">
            <Link
              href={buildHref(slug, { status: query.status, sort: "top" })}
              className={chipClass(query.sort === "top")}
            >
              Top
            </Link>
            <Link
              href={buildHref(slug, { status: query.status, sort: "new" })}
              className={chipClass(query.sort === "new")}
            >
              New
            </Link>
          </div>
        </div>

        {posts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-accent text-brand-navy">
                <Inbox className="size-6" aria-hidden />
              </span>
              <p className="font-medium">
                {query.status || query.page > 1
                  ? "Nothing here"
                  : "No feedback yet"}
              </p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {query.status || query.page > 1
                  ? "Try another filter."
                  : "Be the first to share an idea using the form above."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-3">
            {posts.map((post) => (
              <li key={post.id}>
                <Card className="py-4">
                  <CardContent className="flex items-start gap-4">
                    {/* key berubah kalau data server berubah, supaya state tombol ikut tersinkron */}
                    <VoteButton
                      key={`${post.id}-${post.voteCount}-${post.hasVoted}`}
                      slug={ctx.workspaceSlug}
                      postId={post.id}
                      initialVoted={post.hasVoted}
                      initialCount={post.voteCount}
                      closed={post.status === "closed"}
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/w/${ctx.workspaceSlug}/posts/${post.id}`}
                          className="font-medium hover:underline"
                        >
                          {post.title}
                        </Link>
                        <StatusBadge status={post.status} />
                      </div>

                      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                        <span>by {post.authorName ?? "Former member"}</span>
                        <span aria-hidden>·</span>
                        <span>
                          {post.createdAt.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <span aria-hidden>·</span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="size-3.5" aria-hidden />
                          {post.commentCount}
                        </span>
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}

        {(query.page > 1 || hasNext) && (
          <div className="flex justify-between">
            {query.page > 1 ? (
              <Link
                href={buildHref(slug, { ...query, page: query.page - 1 })}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            {hasNext && (
              <Link
                href={buildHref(slug, { ...query, page: query.page + 1 })}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Next
              </Link>
            )}
          </div>
        )}
      </section>
    </WorkspaceShell>
  );
}

export default function WorkspacePage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <BoardContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}