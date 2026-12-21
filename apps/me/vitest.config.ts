import { tmpdir } from "node:os";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // opengraph-image.test.ts imports the Satori .tsx layouts. Astro's tsconfig
  // sets jsx: "preserve", which Vite 8 leaves untransformed in tests; the React
  // plugin transforms the JSX (automatic runtime) so the modules can load.
  plugins: [react()],
  resolve: {
    alias: {
      "#art-images": path.resolve(__dirname, "./src/features/art/lib/images/fixtures.ts"),
      "#": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    "import.meta.env.SITE": JSON.stringify("https://example.com"),
  },
  test: {
    // Link-card tests download stubbed images; keep them out of the build's store.
    env: { REMOTE_IMAGE_STORE_DIR: path.join(tmpdir(), "kkhys-me-remote-images-test") },
    exclude: ["node_modules", ".direnv"],
    coverage: {
      include: ["src/utils/*.ts", "src/lib/**/*.ts", "src/features/**/*.ts"],
      exclude: [
        "src/lib/expressive-code.ts",
        "src/lib/rehype-mermaid-options.ts",
        "src/features/notes/lib/markdown.ts",
        "src/features/notes/loaders/note-loader.ts",
        "src/features/notes/utils/image.ts",
      ],
      thresholds: {
        lines: 98.12,
        functions: 96.52,
        branches: 95.01,
        statements: 97.47,
        autoUpdate: true,
      },
    },
  },
});
