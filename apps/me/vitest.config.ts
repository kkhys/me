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
        lines: 96.8,
        functions: 92.66,
        branches: 93.33,
        statements: 95.55,
        autoUpdate: true,
      },
    },
  },
});
