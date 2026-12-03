"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/form-error";
import { createPostAction } from "./actions";
import type { FormState } from "./types";

const initialState: FormState = {};

export function NewPostForm({ slug }: { slug: string }) {
  const [state, formAction, pending] = useActionState(
    createPostAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />

      <div className="space-y-2">
        <Label htmlFor="post-title">Title</Label>
        <Input
          id="post-title"
          name="title"
          maxLength={120}
          placeholder="Short, descriptive title"
          defaultValue={state.values?.title}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="post-body">
          Details <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="post-body"
          name="body"
          rows={4}
          maxLength={5000}
          placeholder="What problem would this solve? Any context helps."
          defaultValue={state.values?.body}
        />
      </div>

      <FormError message={state.error} />

      <Button type="submit" disabled={pending}>
        {pending ? "Posting..." : "Submit feedback"}
      </Button>
    </form>
  );
}