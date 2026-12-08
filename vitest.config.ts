import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'json-summary', 'html', 'lcov', 'clover'],
      reportsDirectory: './coverage',
      exclude: [
        'node_modules/',
		'*.yml',
		'*.json',
		'.github/',
        'dist/',
        '**/*.test.ts',
        '**/test-utils/**',
        '**/*.d.ts',
        '**/types.ts',
        '**/index.ts',
        '**/vite.config.*',
        '**/vitest.config.*',
      ],
      include: ['src/**/*.{js,ts}'],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
  },
  resolve: {
    alias: {
      '~': resolve(__dirname, './src'),
    },
  },
});
