import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

export default mergeConfig(
    viteConfig,
    defineConfig({
        test: {
            environment: "jsdom",
            // jsdom を、テストのファイルごとではなくワーカーごとに1回だけ作る（既定の forks では、時間の多くを jsdom を作るのに使う）。
            // ファイルごとの分け隔て（グローバルの変数、モジュール）は、既定と同じく保つ
            pool: "vmThreads",
            // 1つのテストで続けて待っても、src/test/setup.ts の待ち時間（10秒）より先に打ち切らないようにする
            testTimeout: 30_000,
            setupFiles: ["./src/test/setup.ts"],
            // Playwright の E2E は vitest で実行しない。
            exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
        },
    }),
);
