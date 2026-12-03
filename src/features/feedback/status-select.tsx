"use client";

import { useState, useTransition } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { feedbackStatuses, statusLabels } from "@/lib/feedback-status";
import type { FeedbackStatus } from "@/lib/feedback-status";
import { updatePostStatusAction } from "./actions";

type StatusSelectProps = {
  slug: string;
  postId: string;
  status: FeedbackStatus;
};

export function StatusSelect({ slug, postId, status }: StatusSelectProps) {
  const [value, setValue] = useState<FeedbackStatus>(status);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: FeedbackStatus) {
    setValue(next);
    setError(null);

    startTransition(async () => {
      const res = await updatePostStatusAction({ slug, postId, status: next });
      if (res.error) {
        setValue(status);
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-1">
      <Label htmlFor="status-select" className="text-xs text-muted-foreground">
        Status
      </Label>
      <NativeSelect
        id="status-select"
        className="h-8 w-40"
        value={value}
        disabled={pending}
        onChange={(e) => change(e.target.value as FeedbackStatus)}
      >
        {feedbackStatuses.map((s) => (
          <option key={s} value={s}>
            {statusLabels[s]}
          </option>
        ))}
      </NativeSelect>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}