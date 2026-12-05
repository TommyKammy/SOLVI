import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // DBを共有するため直列実行する
    fileParallelism: false,
    testTimeout: 20_000,
    // カバレッジは**計測して残す**ところまで(WP-P1-CI-061)。
    // 閾値は製品判断なので、このWPでは決めない(§5 Out of Scope)。
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'lcov'],
      reportsDirectory: 'coverage',
      include: [
        'services/*/src/**/*.ts',
        'packages/shared/src/**/*.ts',
        'apps/web/src/**/*.{ts,tsx}',
      ],
      exclude: ['**/*.d.ts', '**/*.test.ts', '**/dist/**'],
      all: true,
    },
  },
});
