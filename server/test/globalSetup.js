// Prepara la base de datos de pruebas una sola vez: la crea si falta y la deja con el
// esquema recién migrado (se revierten y vuelven a aplicar todas las migraciones).
import { crearBaseSiNoExiste, migrar } from '../src/db/migraciones.js';

export default async function setup() {
  // Este archivo corre en el proceso principal de Vitest, donde no se aplica `test.env`:
  // se fuerza el entorno antes de leer la configuración para no tocar nunca la base de
  // datos de desarrollo.
  process.env.NODE_ENV = 'test';
  const { env } = await import('../src/config/env.js');
  if (!env.databaseUrl) throw new Error('Las pruebas necesitan DATABASE_URL (ver .env.example)');
  await crearBaseSiNoExiste(env.databaseUrl);
  await migrar(env.databaseUrl, { direccion: 'down', cantidad: Infinity, silencioso: true });
  await migrar(env.databaseUrl, { silencioso: true });
}
