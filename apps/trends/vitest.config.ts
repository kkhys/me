import path from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    alias: {
      "#": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    exclude: ["node_modules", ".direnv", "dist"],
    coverage: {
      include: ["src/utils/*.ts", "src/features/**/*.ts"],
      thresholds: {
        lines: 72.39,
        functions: 79.9,
        branches: 75.62,
        statements: 73.47,
        autoUpdate: true,
      },
    },
  },
});
