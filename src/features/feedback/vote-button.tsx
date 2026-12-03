"use client";

import { useState, useTransition } from "react";
import { ChevronUp } from "lucide-react";
import { setVoteAction } from "./actions";
import { cn } from "cn";

type VoteButtonProps = {
  slug: string;
  postId: string;
  initialVoted: boolean;
  initialCount: number;
  closed: boolean;
};

export function VoteButton({
  slug,
  postId,
  initialVoted,
  initialCount,
  closed,
}: VoteButtonProps) {
  const [voted, setVoted] = useState(initialVoted);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const previous = { voted, count };
    const next = !voted;

    // Optimistic update: tampilan berubah dulu, dikoreksi kalau server menolak
    setVoted(next);
    setCount(count + (next ? 1 : -1));
    setError(null);

    startTransition(async () => {
      const res = await setVoteAction({ slug, postId, voted: next });

      if (res.error) {
        setVoted(previous.voted);
        setCount(previous.count);
        setError(res.error);
        return;
      }

      if (typeof res.voteCount === "number") setCount(res.voteCount);
      if (typeof res.voted === "boolean") setVoted(res.voted);
    });
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={toggle}
        // Post yang closed tidak menerima vote baru, tapi vote lama boleh dicabut
        disabled={pending || (closed && !voted)}
        aria-pressed={voted}
        aria-label={voted ? "Remove your vote" : "Vote for this post"}
        className={cn(
          "flex w-12 flex-col items-center rounded-lg border py-1.5 text-sm font-semibold transition-colors",
          "disabled:cursor-not-allowed disabled:opacity-60",
          voted
            ? "border-brand-pink bg-accent text-foreground"
            : "bg-background text-muted-foreground hover:border-brand-pink hover:text-foreground"
        )}
      >
        <ChevronUp
          className={cn("size-4", voted && "text-brand-pink")}
          aria-hidden
        />
        <span>{count}</span>
      </button>
      {error && (
        <p role="alert" className="max-w-24 text-center text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}