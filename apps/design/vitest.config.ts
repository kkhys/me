import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "#": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    exclude: ["node_modules", ".direnv", "dist", "vrt"],
    coverage: {
      include: ["src/utils/*.ts"],
      thresholds: {
        lines: 95.39,
        functions: 91.89,
        branches: 88.54,
        statements: 92.93,
        autoUpdate: true,
      },
    },
  },
});
