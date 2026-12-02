import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.url(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Env tidak valid:", z.treeifyError(parsed.error));
  throw new Error("Konfigurasi environment tidak valid");
}

export const env = parsed.data;