import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Тесты не ходят в сеть: даже если в .env настроен реальный провайдер,
    // в тестах всегда используется FakeProvider.
    env: { LLM_PROVIDER: "fake" },
    // Интеграционные тесты работают с одной PostgreSQL и serializable-транзакциями:
    // параллельные файлы дают ложные конфликты записи.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      include: ["src/core/**"],
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
