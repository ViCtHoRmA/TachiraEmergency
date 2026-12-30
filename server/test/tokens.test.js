import { afterEach, describe, expect, it, vi } from 'vitest';

const LARGO = 'x'.repeat(40);
const OTRO = 'y'.repeat(40);

async function exigirCon(env) {
  vi.resetModules();
  vi.doMock('../src/config/env.js', () => ({ env }));
  const { exigirSecretos } = await import('../src/services/tokens.js');
  return exigirSecretos;
}

afterEach(() => vi.doUnmock('../src/config/env.js'));

describe('exigirSecretos', () => {
  it('lanza si falta algún secreto', async () => {
    expect(await exigirCon({ NODE_ENV: 'development', JWT_SECRET: LARGO })).toThrow(/Faltan/);
  });

  it('en producción rechaza los secretos de .env.example y los secretos repetidos', async () => {
    const ejemplo = 'cambia_este_secreto_de_acceso_por_uno_largo';
    const produccion = { NODE_ENV: 'production', JWT_SECRET: LARGO, JWT_REFRESH_SECRET: OTRO };
    expect(await exigirCon({ ...produccion, JWT_SECRET: ejemplo })).toThrow(/producción/);
    expect(await exigirCon({ ...produccion, JWT_REFRESH_SECRET: LARGO })).toThrow(/producción/);
    expect(await exigirCon(produccion)).not.toThrow();
  });

  it('en desarrollo acepta los de ejemplo', async () => {
    const ejemplo = 'cambia_este_secreto_de_acceso_por_uno_largo';
    expect(
      await exigirCon({ NODE_ENV: 'development', JWT_SECRET: ejemplo, JWT_REFRESH_SECRET: OTRO }),
    ).not.toThrow();
  });
});
