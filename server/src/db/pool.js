import pg from 'pg';
import { env } from '../config/env.js';

// BIGINT (ids) como número: los ids del proyecto caben de sobra en un entero seguro.
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));

let pool;

/** Devuelve el pool de conexiones compartido, creándolo en el primer uso. */
export function obtenerPool() {
  if (!pool) {
    if (!env.databaseUrl) throw new Error('Falta la variable de entorno DATABASE_URL');
    pool = new pg.Pool({ connectionString: env.databaseUrl });
  }
  return pool;
}

/**
 * Ejecuta una consulta parametrizada.
 * @param {string} texto SQL con marcadores $1, $2…
 * @param {unknown[]} [valores]
 */
export function consultar(texto, valores) {
  return obtenerPool().query(texto, valores);
}

/**
 * Ejecuta `fn` dentro de una transacción: confirma si termina bien y revierte si lanza.
 * @template T
 * @param {(cliente: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function transaccion(fn) {
  const cliente = await obtenerPool().connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

/** Cierra el pool (al terminar un script o las pruebas). */
export async function cerrarPool() {
  if (pool) await pool.end();
  pool = undefined;
}
