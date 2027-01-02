import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 86.13,
        functions: 75,
        branches: 74.72,
        statements: 82.43,
        autoUpdate: true,
      },
    },
  },
});
