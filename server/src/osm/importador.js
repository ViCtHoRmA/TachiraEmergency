import { upsertDesdeOsm } from '../repositories/establecimientos.js';
import { consultaOverpass, normalizarRespuesta } from './normalizar.js';

/**
 * Consulta la Overpass API.
 * @param {string} url
 * @param {string} consulta
 * @param {typeof fetch} [buscar] inyectable para las pruebas
 */
export async function consultarOverpass(url, consulta, buscar = fetch) {
  const respuesta = await buscar(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'TachiraEmergency/0.1 (proyecto académico)',
    },
    body: new URLSearchParams({ data: consulta }),
  });
  if (!respuesta.ok) throw new Error(`Overpass respondió ${respuesta.status}`);
  const datos = await respuesta.json();
  // Overpass responde 200 con un `remark` y resultados parciales si se agota el tiempo o la memoria.
  if (/runtime error/i.test(datos?.remark ?? '')) throw new Error(`Overpass: ${datos.remark}`);
  if (!Array.isArray(datos?.elements))
    throw new Error('Overpass devolvió una respuesta inesperada');
  return datos;
}

/**
 * Prueba cada servidor de Overpass en orden hasta que uno responda: las instancias públicas
 * rechazan conexiones o devuelven 429/504 con frecuencia.
 * @param {string | string[]} urls una URL, varias separadas por comas o un arreglo
 * @param {string} consulta
 * @param {typeof fetch} [buscar]
 */
export async function consultarConRespaldo(urls, consulta, buscar) {
  const lista = (Array.isArray(urls) ? urls : String(urls).split(','))
    .map((u) => u.trim())
    .filter(Boolean);
  if (lista.length === 0) throw new Error('No se configuró ningún servidor de Overpass');
  const fallos = [];
  for (const url of lista) {
    try {
      return await consultarOverpass(url, consulta, buscar);
    } catch (error) {
      const causa = error.cause?.code ? ` (${error.cause.code})` : '';
      fallos.push(`${new URL(url).host}: ${error.message}${causa}`);
    }
  }
  throw new Error(`ningún servidor de Overpass respondió. ${fallos.join('; ')}`);
}

/**
 * Importa los establecimientos de OSM: consulta, normaliza y hace un upsert por `osm_id`.
 * Los registros que ya no tienen fuente `osm` (verificados en campo, por la institución o
 * por la comunidad) no se modifican.
 *
 * @param {{ url: string | string[], bbox?: readonly number[], buscar?: typeof fetch, db?: object }} opciones
 * @returns {Promise<{ recibidos: number, validos: number, insertados: number,
 *   actualizados: number, omitidos: number }>}
 */
export async function importarOsm({ url, bbox, buscar, db }) {
  const respuesta = await consultarConRespaldo(url, consultaOverpass(bbox), buscar);
  const establecimientos = normalizarRespuesta(respuesta);
  const resumen = {
    recibidos: respuesta.elements.length,
    validos: establecimientos.length,
    insertados: 0,
    actualizados: 0,
    omitidos: 0,
  };
  for (const est of establecimientos) {
    const resultado = await upsertDesdeOsm(est, db);
    resumen[`${resultado}s`] += 1;
  }
  return resumen;
}
