import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({ resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { include: ["bench/**/*.bench.ts"], testTimeout: 1_800_000, hookTimeout: 120_000, environment: "node", fileParallelism: false },
});
