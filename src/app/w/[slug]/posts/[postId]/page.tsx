import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CommentDeleteButton } from "@/features/feedback/comment-delete-button";
import { CommentForm } from "@/features/feedback/comment-form";
import { PostActions } from "@/features/feedback/post-actions";
import { RoadmapVisibilityToggle } from "@/features/feedback/roadmap-visibility-toggle";
import { StatusBadge } from "@/features/feedback/status-badge";
import { StatusSelect } from "@/features/feedback/status-select";
import { VoteButton } from "@/features/feedback/vote-button";
import { AppError } from "@/server/error";
import { getPost, listComments } from "@/server/feedback";
import { can, canModifyContent } from "@/server/permissions";
import { getPostRoadmapHidden } from "@/server/roadmap";
import { requireUser } from "@/server/session";
import { requireWorkspace } from "@/server/tenant";

type Props = { params: Promise<{ slug: string; postId: string }> };

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function PostContent({ params }: Props) {
  const { slug, postId } = await params;
  const ctx = await requireWorkspace(slug);
  const user = await requireUser();

  // Post tidak ada / milik workspace lain / ID aneh -> 404
  const post = await getPost(ctx, postId).catch((e) => {
    if (e instanceof AppError) return null;
    throw e;
  });
  if (!post) notFound();

  const comments = await listComments(ctx, postId);

  const isAuthor = post.authorId === ctx.userId;
  const canModify = canModifyContent(ctx.role, isAuthor);
  const canModerate = can(ctx.role, "feedback:moderate");
  const hiddenFromRoadmap = canModerate
    ? await getPostRoadmapHidden(ctx, postId)
    : false;

  return (
    <WorkspaceShell ctx={ctx} userEmail={user.email}>
      <Link
        href={`/w/${ctx.workspaceSlug}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All feedback
      </Link>

      <Card>
        <CardContent className="flex items-start gap-4">
          <VoteButton
            key={`${post.id}-${post.voteCount}-${post.hasVoted}`}
            slug={ctx.workspaceSlug}
            postId={post.id}
            initialVoted={post.hasVoted}
            initialCount={post.voteCount}
            closed={post.status === "closed"}
          />

          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">
                  {post.title}
                </h1>
                <StatusBadge status={post.status} />
              </div>
              <p className="text-sm text-muted-foreground">
                by {post.authorName ?? "Former member"} ·{" "}
                {formatDate(post.createdAt)}
              </p>
            </div>

            {/* Teks dirender sebagai teks biasa (React meng-escape), jadi HTML/script dari user tidak dieksekusi */}
            {post.body && (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                {post.body}
              </p>
            )}

            {(canModerate || canModify) && (
              <div className="flex flex-wrap items-end gap-6 border-t pt-4">
                {canModerate && (
                  <StatusSelect
                    slug={ctx.workspaceSlug}
                    postId={post.id}
                    status={post.status}
                  />
                )}
                {canModerate && (
                  <RoadmapVisibilityToggle
                    slug={ctx.workspaceSlug}
                    postId={post.id}
                    hidden={hiddenFromRoadmap}
                  />
                )}
                {canModify && (
                  <PostActions
                    slug={ctx.workspaceSlug}
                    postId={post.id}
                    title={post.title}
                    body={post.body}
                  />
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Comments ({comments.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No comments yet. Start the conversation below.
            </p>
          ) : (
            <ul className="divide-y">
              {comments.map((c) => (
                <li key={c.id} className="space-y-1 py-3 first:pt-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm">
                      <span className="font-medium">
                        {c.authorName ?? "Former member"}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {formatDate(c.createdAt)}
                      </span>
                    </p>
                    {canModifyContent(ctx.role, c.authorId === ctx.userId) && (
                      <CommentDeleteButton
                        slug={ctx.workspaceSlug}
                        postId={post.id}
                        commentId={c.id}
                      />
                    )}
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {c.body}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <CommentForm slug={ctx.workspaceSlug} postId={post.id} />
        </CardContent>
      </Card>
    </WorkspaceShell>
  );
}

export default function PostPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="p-6 text-sm text-muted-foreground">Loading...</p>}
    >
      <PostContent params={params} />
    </Suspense>
  );
}