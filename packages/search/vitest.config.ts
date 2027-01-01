import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 85.95,
        functions: 74.39,
        branches: 74.43,
        statements: 82.52,
        autoUpdate: true,
      },
    },
  },
});
