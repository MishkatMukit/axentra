import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { conditions: ["development"] },
  ssr: { resolve: { conditions: ["development"] } },
  test: {
    include: ["src/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      // Integration tests run only when TEST_DATABASE_URL is set; otherwise the DB is unreachable on purpose
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://test:test@127.0.0.1:1/axentra_test",
      // Unreachable unless TEST_REDIS_URL is set; unit tests mock Redis
      REDIS_URL: process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:1",
      JWT_ACCESS_SECRET: "test-only-secret-at-least-32-characters-long",
      // Fake OAuth client so the Google routes are mounted; tests never reach Google
      GOOGLE_CLIENT_ID: "test-client-id",
      GOOGLE_CLIENT_SECRET: "test-client-secret",
    },
  },
});
