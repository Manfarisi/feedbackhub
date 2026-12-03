import { z } from "zod";
import type { ZodType } from "zod";
import { AppError } from "@/server/error";

export function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError(result.error.issues[0].message);
  return result.data;
}

export function isUuid(value: string) {
  return z.uuid().safeParse(value).success;
}