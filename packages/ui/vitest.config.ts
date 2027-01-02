import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    // Link-card tests download stubbed images; keep them out of the build's store.
    env: { REMOTE_IMAGE_STORE_DIR: join(tmpdir(), "kkhys-ui-remote-images-test") },
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 91.16,
        functions: 90.14,
        branches: 89.2,
        statements: 90.84,
        autoUpdate: true,
      },
    },
  },
});
