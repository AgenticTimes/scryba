import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    passWithNoTests: true, // T2 起有真实测试,移除此项
  },
});
