"use client";

import { useState, useTransition } from "react";
import { setWorkspacePublicAction } from "./actions";
import { cn } from "cn";

type PublicToggleProps = {
  slug: string;
  initialPublic: boolean;
};

export function PublicToggle({ slug, initialPublic }: PublicToggleProps) {
  const [enabled, setEnabled] = useState(initialPublic);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    setError(null);

    startTransition(async () => {
      const res = await setWorkspacePublicAction({ slug, isPublic: next });
      if (res.error) {
        setEnabled(!next);
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Enable public pages"
          disabled={pending}
          onClick={toggle}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60",
            enabled ? "bg-brand-pink" : "bg-input"
          )}
        >
          <span
            className={cn(
              "inline-block size-5 rounded-full bg-white shadow transition-transform",
              enabled ? "translate-x-5" : "translate-x-0.5"
            )}
          />
        </button>
        <span className="text-sm font-medium">
          {enabled ? "Public pages are on" : "Public pages are off"}
        </span>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}