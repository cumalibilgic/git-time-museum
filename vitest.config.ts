import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'shared', root: './shared', include: ['tests/**/*.test.ts'] } },
      { test: { name: 'frontend', root: './frontend', include: ['tests/**/*.test.ts'] } },
      {
        test: {
          name: 'backend',
          root: './backend',
          include: ['tests/**/*.test.ts'],
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
