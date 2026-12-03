"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/form-error";
import { deletePostAction, updatePostAction } from "./actions";
import type { FormState } from "./types";

type PostActionsProps = {
  slug: string;
  postId: string;
  title: string;
  body: string;
};

export function PostActions({ slug, postId, title, body }: PostActionsProps) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    if (!window.confirm("Delete this post? This can't be undone.")) return;
    setError(null);

    startTransition(async () => {
      const res = await deletePostAction({ slug, postId });
      // Kalau sukses, action melakukan redirect, jadi baris ini hanya jalan saat gagal
      if (res?.error) setError(res.error);
    });
  }

  if (editing) {
    return (
      <EditPostForm
        slug={slug}
        postId={postId}
        title={title}
        body={body}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button variant="outline" size="sm" disabled={pending} onClick={remove}>
          {pending ? "Deleting..." : "Delete"}
        </Button>
      </div>
      <FormError message={error} />
    </div>
  );
}

const initialState: FormState = {};

function EditPostForm({
  slug,
  postId,
  title,
  body,
  onDone,
}: PostActionsProps & { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    updatePostAction,
    initialState
  );

  useEffect(() => {
    if (state.success) onDone();
  }, [state.success, onDone]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="postId" value={postId} />

      <div className="space-y-2">
        <Label htmlFor="edit-title">Title</Label>
        <Input
          id="edit-title"
          name="title"
          maxLength={120}
          defaultValue={state.values?.title ?? title}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="edit-body">Details</Label>
        <Textarea
          id="edit-body"
          name="body"
          rows={5}
          maxLength={5000}
          defaultValue={state.values?.body ?? body}
        />
      </div>

      <FormError message={state.error} />

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}