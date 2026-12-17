import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Link-card tests download stubbed images; keep them out of the build's store.
    env: { REMOTE_IMAGE_STORE_DIR: path.join(tmpdir(), "kkhys-ui-remote-images-test") },
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 91.62,
        functions: 89.85,
        branches: 86.43,
        statements: 90.16,
        autoUpdate: true,
      },
    },
  },
});
