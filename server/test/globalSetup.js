// Prepara la base de datos de pruebas una sola vez: la crea si falta y la deja con el
// esquema recién migrado (se revierten y vuelven a aplicar todas las migraciones).
import { env } from '../src/config/env.js';
import { crearBaseSiNoExiste, migrar } from '../src/db/migraciones.js';

export default async function setup() {
  if (!env.databaseUrl) throw new Error('Las pruebas necesitan DATABASE_URL (ver .env.example)');
  await crearBaseSiNoExiste(env.databaseUrl);
  await migrar(env.databaseUrl, { direccion: 'down', cantidad: Infinity, silencioso: true });
  await migrar(env.databaseUrl, { silencioso: true });
}
