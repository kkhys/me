import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 89.81,
        functions: 87.03,
        branches: 83.71,
        statements: 88.01,
        autoUpdate: true,
      },
    },
  },
});
