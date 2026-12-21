import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  // Every test file seeds ~10,000 London + Toronto listings into an in-memory database, so a
  // full parallel run needs more than the default 5 s per test.
  test: { environment: "node", include: ["tests/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 60_000 },
});
