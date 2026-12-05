import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "#": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    "import.meta.env.SITE": JSON.stringify("https://example.com"),
  },
  test: {
    exclude: ["node_modules", ".direnv"],
    coverage: {
      include: ["src/utils/*.ts", "src/lib/**/*.ts", "src/features/**/*.ts"],
      exclude: ["src/lib/expressive-code.ts", "src/lib/rehype-mermaid-options.ts"],
      thresholds: {
        lines: 96.6,
        functions: 92.19,
        branches: 93.3,
        statements: 95.26,
        autoUpdate: true,
      },
    },
  },
});
