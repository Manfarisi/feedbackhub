"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/form-error";
import { createCommentAction } from "./actions";
import type { FormState } from "./types";

const initialState: FormState = {};

type CommentFormProps = { slug: string; postId: string };

export function CommentForm({ slug, postId }: CommentFormProps) {
  const [state, formAction, pending] = useActionState(
    createCommentAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="postId" value={postId} />

      <div className="space-y-2">
        <Label htmlFor="comment-body">Add a comment</Label>
        <Textarea
          id="comment-body"
          name="body"
          rows={3}
          maxLength={2000}
          placeholder="Share your thoughts..."
          defaultValue={state.values?.body}
        />
      </div>

      <FormError message={state.error} />

      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Posting..." : "Post comment"}
      </Button>
    </form>
  );
}