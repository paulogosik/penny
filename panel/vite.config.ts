import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  build: { assetsInlineLimit: 0 },
  server: {
    proxy: {
      "/api/": {
        target: process.env.BACKEND_URL ?? "http://localhost:8080",
        configure: (proxy) => {
          proxy.on("proxyReq", (request) => request.removeHeader("X-Telegram-User-Id"));
        },
      },
    },
  },
  test: {
    env: { TZ: "America/Sao_Paulo" },
    testTimeout: 20_000,
    restoreMocks: true,
    unstubGlobals: true,
    projects: [
      {
        extends: true,
        test: { name: "tela", environment: "jsdom", include: ["test/**/*.test.tsx"], setupFiles: ["test/support/setup.ts"] },
      },
      {
        extends: true,
        test: { name: "node", environment: "node", include: ["test/**/*.test.ts"] },
      },
    ],
  },
});
