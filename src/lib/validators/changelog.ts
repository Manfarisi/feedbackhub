import { z } from "zod";

export const changelogInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be at most 120 characters"),
  body: z
    .string()
    .trim()
    .min(1, "Write something about this update")
    .max(10000, "Body must be at most 10000 characters"),
});