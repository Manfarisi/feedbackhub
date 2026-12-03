import { z } from "zod";

export const widgetFeedbackSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be at most 120 characters"),
  body: z
    .string()
    .trim()
    .max(5000, "Details must be at most 5000 characters")
    .default(""),
  name: z.string().trim().max(80, "Name must be at most 80 characters").default(""),
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .default("")
    .refine(
      (v) => v === "" || z.email().safeParse(v).success,
      "Enter a valid email address"
    ),
});