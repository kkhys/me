import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    alias: {
      "#": resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    exclude: ["node_modules", ".direnv", "dist"],
    coverage: {
      include: ["src/utils/*.ts", "src/features/**/*.ts"],
      thresholds: {
        lines: 73.13,
        functions: 79.81,
        branches: 75.48,
        statements: 73.74,
        autoUpdate: true,
      },
    },
  },
});
