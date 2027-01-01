import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: {
        lines: 86.09,
        functions: 74.69,
        branches: 74.15,
        statements: 82.43,
        autoUpdate: true,
      },
    },
  },
});
