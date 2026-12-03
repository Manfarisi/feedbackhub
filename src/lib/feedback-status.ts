export const feedbackStatuses = [
  "open",
  "planned",
  "in_progress",
  "completed",
  "closed",
] as const;

export type FeedbackStatus = (typeof feedbackStatuses)[number];

export const statusLabels: Record<FeedbackStatus, string> = {
  open: "Open",
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  closed: "Closed",
};