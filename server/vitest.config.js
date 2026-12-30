import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test' },
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/index.js'] },
  },
});
