import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test' },
    globalSetup: './test/globalSetup.js',
    // Las pruebas de integración comparten una base de datos: se ejecutan en serie.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Puntos de entrada (CLI y arranque): solo llaman a funciones ya cubiertas.
      exclude: ['src/index.js', 'src/scripts/**'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
