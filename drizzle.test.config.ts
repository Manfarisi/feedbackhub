import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Config khusus database TEST: hanya membaca .env.test
config({ path: ".env.test", override: true, quiet: true });

// Pengaman: menolak jalan kalau bukan .env.test yang terbaca
if (process.env.TEST_DB_CONFIRM !== "yes") {
  throw new Error(
    "TEST_DB_CONFIRM tidak ditemukan. Pastikan .env.test ada dan berisi DATABASE_URL database TEST."
  );
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});