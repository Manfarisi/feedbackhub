"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/form-error";
import type { FormState } from "@/features/feedback/types";
import {
  deleteEntryAction,
  setEntryPublishedAction,
  updateEntryAction,
} from "./actions";

type EntryActionsProps = {
  slug: string;
  entryId: string;
  title: string;
  body: string;
  published: boolean;
};

export function EntryActions({
  slug,
  entryId,
  title,
  body,
  published,
}: EntryActionsProps) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function togglePublished() {
    setError(null);

    startTransition(async () => {
      const res = await setEntryPublishedAction({
        slug,
        entryId,
        published: !published,
      });
      if (res.error) setError(res.error);
    });
  }

  function remove() {
    if (!window.confirm("Delete this entry? This can't be undone.")) return;
    setError(null);

    startTransition(async () => {
      const res = await deleteEntryAction({ slug, entryId });
      if (res.error) setError(res.error);
    });
  }

  if (editing) {
    return (
      <EditEntryForm
        slug={slug}
        entryId={entryId}
        title={title}
        body={body}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={pending} onClick={togglePublished}>
          {published ? "Unpublish" : "Publish"}
        </Button>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button variant="outline" size="sm" disabled={pending} onClick={remove}>
          Delete
        </Button>
      </div>
      <FormError message={error} />
    </div>
  );
}

const initialState: FormState = {};

function EditEntryForm({
  slug,
  entryId,
  title,
  body,
  onDone,
}: Omit<EntryActionsProps, "published"> & { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    updateEntryAction,
    initialState
  );

  useEffect(() => {
    if (state.success) onDone();
  }, [state.success, onDone]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="entryId" value={entryId} />

      <div className="space-y-2">
        <Label htmlFor={`edit-title-${entryId}`}>Title</Label>
        <Input
          id={`edit-title-${entryId}`}
          name="title"
          maxLength={120}
          defaultValue={state.values?.title ?? title}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`edit-body-${entryId}`}>What changed?</Label>
        <Textarea
          id={`edit-body-${entryId}`}
          name="body"
          rows={6}
          maxLength={10000}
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