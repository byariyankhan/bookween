import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests only, and deliberately so: everything here runs against pure
// modules with no database, no network and no running server, so `pnpm test`
// is safe to put in front of every deploy. The end-to-end passes that exercise
// real Postgres/Redis stay what they have always been — scripts run by hand
// against the sandbox stack.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
