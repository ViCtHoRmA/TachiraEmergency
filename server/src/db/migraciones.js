import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import pg from 'pg';

const DIRECTORIO = fileURLToPath(new URL('../../migrations', import.meta.url));

/**
 * Aplica (o revierte) las migraciones versionadas de `server/migrations`.
 * @param {string} databaseUrl
 * @param {{ direccion?: 'up' | 'down', cantidad?: number, silencioso?: boolean }} [opciones]
 */
export function migrar(databaseUrl, { direccion = 'up', cantidad, silencioso = false } = {}) {
  const callar = () => {};
  return runner({
    databaseUrl,
    dir: DIRECTORIO,
    direction: direccion,
    count: cantidad ?? (direccion === 'up' ? Infinity : 1),
    migrationsTable: 'migraciones',
    logger: silencioso
      ? { debug: callar, info: callar, warn: callar, error: console.error }
      : undefined,
  });
}

/**
 * Crea la base de datos indicada en la URL si todavía no existe.
 * @param {string} databaseUrl
 */
export async function crearBaseSiNoExiste(databaseUrl) {
  const url = new URL(databaseUrl);
  const nombre = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const cliente = new pg.Client({ connectionString: url.toString() });
  await cliente.connect();
  try {
    const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      nombre,
    ]);
    // CREATE DATABASE no admite parámetros: el nombre se escapa como identificador.
    if (rowCount === 0) await cliente.query(`CREATE DATABASE ${pg.escapeIdentifier(nombre)}`);
  } finally {
    await cliente.end();
  }
}
