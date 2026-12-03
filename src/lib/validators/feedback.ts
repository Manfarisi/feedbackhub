import { z } from "zod";
import { feedbackStatuses } from "@/lib/feedback-status";

export const postInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be at most 120 characters"),
  body: z
    .string()
    .trim()
    .max(5000, "Description must be at most 5000 characters")
    .default(""),
});

export const commentInputSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Comment can't be empty")
    .max(2000, "Comment must be at most 2000 characters"),
});

export const statusSchema = z.enum(feedbackStatuses, "Invalid status");