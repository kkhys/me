import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 90.32,
        functions: 87.71,
        branches: 84.48,
        statements: 88.57,
        autoUpdate: true,
      },
    },
  },
});
