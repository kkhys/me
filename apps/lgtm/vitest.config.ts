import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // lgtm-image.test.tsx imports the Satori .tsx pipeline. Astro's tsconfig sets
  // jsx: "preserve", which Vite 8 leaves untransformed in tests; the React
  // plugin transforms the JSX (automatic runtime) so the module can load.
  plugins: [react()],
  resolve: {
    alias: {
      "#": resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    exclude: ["**/node_modules/**", "**/dist/**", "**/.direnv/**"],
    // lgtm-image.test.tsx encodes AVIF through sharp for every case; on the
    // CI runners one encode lands around the 5s default and fails the job.
    testTimeout: 20_000,
    coverage: {
      include: [
        "src/components/lgtm-image.tsx",
        "src/pages/[id]-[size].[format].ts",
        "src/pages/[id].[format].ts",
        "src/pages/api/ids.json.ts",
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 80,
        statements: 100,
        autoUpdate: true,
      },
    },
  },
});
