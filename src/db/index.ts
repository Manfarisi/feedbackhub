import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/env";
import * as schema from "./schema";

// Di mode dev, Next.js me-reload modul berkali-kali (HMR).
// Simpan pool di globalThis supaya koneksi tidak menumpuk.
const globalForDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalForDb.pool ?? new Pool({ connectionString: env.DATABASE_URL });

if (env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}

export { pool };
export const db = drizzle(pool, { schema });