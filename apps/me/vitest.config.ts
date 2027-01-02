import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    alias: {
      "#art-images": resolve(import.meta.dirname, "./src/features/art/lib/images/fixtures.ts"),
      "#": resolve(import.meta.dirname, "./src"),
    },
  },
  define: {
    "import.meta.env.SITE": JSON.stringify("https://example.com"),
  },
  test: {
    // Link-card tests download stubbed images; keep them out of the build's store.
    env: { REMOTE_IMAGE_STORE_DIR: join(tmpdir(), "kkhys-me-remote-images-test") },
    exclude: ["node_modules", ".direnv"],
    coverage: {
      include: ["src/utils/*.ts", "src/lib/**/*.ts", "src/features/**/*.ts"],
      exclude: [
        "src/lib/expressive-code.ts",
        "src/lib/rehype-mermaid-options.ts",
        "src/features/notes/lib/markdown.ts",
        "src/features/notes/loaders/note-loader.ts",
        "src/features/notes/utils/image.ts",
        "src/features/*/config/image-widths.ts",
      ],
      thresholds: {
        lines: 98.77,
        functions: 98.09,
        branches: 97.28,
        statements: 98.58,
        autoUpdate: true,
      },
    },
  },
});
