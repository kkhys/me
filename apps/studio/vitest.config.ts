import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/__tests__/**/*.test.ts"],
    coverage: {
      include: [
        "src/note-store.ts",
        "src/note-filter.ts",
        "src/note-format.ts",
        "src/request-guard.ts",
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
        autoUpdate: true,
      },
    },
  },
});
