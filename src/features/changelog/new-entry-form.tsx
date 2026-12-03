"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/form-error";
import type { FormState } from "@/features/feedback/types";
import { createEntryAction } from "./actions";

const initialState: FormState = {};

export function NewEntryForm({ slug }: { slug: string }) {
  const [state, formAction, pending] = useActionState(
    createEntryAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />

      <div className="space-y-2">
        <Label htmlFor="entry-title">Title</Label>
        <Input
          id="entry-title"
          name="title"
          maxLength={120}
          placeholder="e.g. Dark mode is here"
          defaultValue={state.values?.title}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="entry-body">What changed?</Label>
        <Textarea
          id="entry-body"
          name="body"
          rows={6}
          maxLength={10000}
          placeholder="Describe the update..."
          defaultValue={state.values?.body}
        />
      </div>

      <FormError message={state.error} />

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save as draft"}
      </Button>
    </form>
  );
}