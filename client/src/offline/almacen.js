import { openDB } from 'idb';

const BASE = 'tachira-emergencia';
const ALMACEN = 'directorio';
const CLAVE = 'san-cristobal';

/**
 * Copia local del directorio en IndexedDB (F1.22). Solo contiene datos públicos de los
 * establecimientos: la ubicación de la persona nunca se guarda.
 *
 * @typedef {{ establecimientos: object[], sincronizadoEn: string }} CopiaDirectorio
 */

function abrir() {
  return openDB(BASE, 1, {
    upgrade(db) {
      db.createObjectStore(ALMACEN);
    },
  });
}

/**
 * Guarda el directorio descargado. Si el navegador no permite IndexedDB (modo privado, cuota
 * agotada) no falla: la app sigue funcionando con conexión.
 * @param {object[]} establecimientos
 * @param {Date} [ahora]
 * @returns {Promise<string | null>} Fecha ISO de la sincronización, o null si no se pudo guardar.
 */
export async function guardarDirectorio(establecimientos, ahora = new Date()) {
  const sincronizadoEn = ahora.toISOString();
  try {
    const db = await abrir();
    await db.put(ALMACEN, { establecimientos, sincronizadoEn }, CLAVE);
    db.close();
    return sincronizadoEn;
  } catch {
    return null;
  }
}

/**
 * Lee la última copia guardada.
 * @returns {Promise<CopiaDirectorio | null>}
 */
export async function leerDirectorio() {
  try {
    const db = await abrir();
    const copia = await db.get(ALMACEN, CLAVE);
    db.close();
    return copia ?? null;
  } catch {
    return null;
  }
}
