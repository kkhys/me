import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 82.99,
        functions: 75.9,
        branches: 74.72,
        statements: 82.5,
        autoUpdate: true,
      },
    },
  },
});
