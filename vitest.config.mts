import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "vitest/config";

// Muat .env dulu, lalu timpa dengan .env.test.
// Penting: ini jalan di proses utama, jadi worker tes mewarisi nilainya.
config({ path: ".env", quiet: true });
config({ path: ".env.test", override: true, quiet: true });

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      // Paket "server-only" sengaja error di luar Next.js, jadi di tes diganti stub kosong
      "server-only": path.resolve(process.cwd(), "tests/stubs/server-only.ts"),
    },
  },
});