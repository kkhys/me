import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 81.27,
        functions: 67.94,
        branches: 67.94,
        statements: 77.77,
        autoUpdate: true,
      },
    },
  },
});
