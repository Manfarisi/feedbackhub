"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteCommentAction } from "./actions";

type CommentDeleteButtonProps = {
  slug: string;
  postId: string;
  commentId: string;
};

export function CommentDeleteButton({
  slug,
  postId,
  commentId,
}: CommentDeleteButtonProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    if (!window.confirm("Delete this comment?")) return;
    setError(null);

    startTransition(async () => {
      const res = await deleteCommentAction({ slug, postId, commentId });
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-muted-foreground"
        disabled={pending}
        onClick={remove}
      >
        {pending ? "Deleting..." : "Delete"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}