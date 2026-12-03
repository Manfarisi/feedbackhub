"use client";

import { useState, useTransition } from "react";
import { setRoadmapHiddenAction } from "./roadmap-actions";

type RoadmapVisibilityToggleProps = {
  slug: string;
  postId: string;
  hidden: boolean;
};

export function RoadmapVisibilityToggle({
  slug,
  postId,
  hidden,
}: RoadmapVisibilityToggleProps) {
  const [value, setValue] = useState(hidden);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setValue(next);
    setError(null);

    startTransition(async () => {
      const res = await setRoadmapHiddenAction({ slug, postId, hidden: next });
      if (res.error) {
        setValue(!next);
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-1">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value}
          disabled={pending}
          onChange={(e) => change(e.target.checked)}
          className="size-4 accent-brand-pink"
        />
        Hide from public roadmap
      </label>
      <p className="text-xs text-muted-foreground">
        Only Planned, In progress, and Completed posts can appear publicly.
      </p>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}