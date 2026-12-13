import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 90.43,
        functions: 87.93,
        branches: 84.74,
        statements: 88.68,
        autoUpdate: true,
      },
    },
  },
});
