import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 85.36,
        functions: 73.41,
        branches: 71.87,
        statements: 81.79,
        autoUpdate: true,
      },
    },
  },
});
