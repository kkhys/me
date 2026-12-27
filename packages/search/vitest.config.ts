import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 79.92,
        functions: 62.16,
        branches: 67.6,
        statements: 76.75,
        autoUpdate: true,
      },
    },
  },
});
