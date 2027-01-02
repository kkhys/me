import path from "node:path";
import { defineConfig } from "vite-plus";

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
        branches: 89.47,
        statements: 92.93,
        autoUpdate: true,
      },
    },
  },
});
