import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    alias: {
      "#": resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    exclude: ["node_modules", ".direnv", "dist", "vrt"],
    coverage: {
      include: ["src/utils/*.ts"],
      thresholds: {
        lines: 93.92,
        functions: 91.89,
        branches: 89.47,
        statements: 93.22,
        autoUpdate: true,
      },
    },
  },
});
