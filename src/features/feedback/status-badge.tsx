import { statusLabels } from "@/lib/feedback-status";
import type { FeedbackStatus } from "@/lib/feedback-status";
import { cn } from "cn";

const styles: Record<FeedbackStatus, string> = {
  open: "bg-secondary text-foreground",
  planned: "bg-accent text-foreground",
  in_progress: "bg-brand-pink text-brand-navy",
  completed: "bg-brand-navy text-white",
  closed: "bg-muted text-muted-foreground",
};

export function StatusBadge({
  status,
  className,
}: {
  status: FeedbackStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        styles[status],
        className
      )}
    >
      {statusLabels[status]}
    </span>
  );
}