import { afterAll } from "vitest";
import { pool } from "@/db";

// Pengaman: tes TIDAK BOLEH jalan kalau DATABASE_URL bukan database test.
// Penanda ini hanya ada di .env.test.
if (process.env.TEST_DB_CONFIRM !== "yes") {
  throw new Error(
    "TEST_DB_CONFIRM tidak ditemukan. Pastikan .env.test ada dan berisi DATABASE_URL database TEST."
  );
}

afterAll(async () => {
  await pool.end();
});