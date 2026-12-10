import { defineConfig } from 'vitest/config';

const PAGES_BASE = '/Claude-BlockStacker/';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? PAGES_BASE : '/',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
