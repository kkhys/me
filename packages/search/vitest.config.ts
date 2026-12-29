import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 85.31,
        functions: 73.07,
        branches: 71.15,
        statements: 81.79,
        autoUpdate: true,
      },
    },
  },
});
