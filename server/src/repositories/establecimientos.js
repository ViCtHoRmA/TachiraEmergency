import { obtenerPool } from '../db/pool.js';

/** Columnas que se devuelven al leer un establecimiento (la ubicación, como lat/lng). */
export const COLUMNAS = `
  id, nombre, tipo, direccion,
  ST_Y(ubicacion::geometry) AS lat, ST_X(ubicacion::geometry) AS lng,
  telefonos, servicios, es_24h, horario, fecha_verificacion, fuente, nivel_confianza,
  osm_id, activo, creado_en, actualizado_en`;

/** Convierte una fila de la base de datos al formato de la API (camelCase). */
export function aEstablecimiento(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    nombre: fila.nombre,
    tipo: fila.tipo,
    direccion: fila.direccion,
    lat: fila.lat,
    lng: fila.lng,
    telefonos: fila.telefonos,
    servicios: fila.servicios,
    es24h: fila.es_24h,
    horario: fila.horario,
    fechaVerificacion: fila.fecha_verificacion,
    fuente: fila.fuente,
    nivelConfianza: fila.nivel_confianza,
    osmId: fila.osm_id,
    activo: fila.activo,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
  };
}

/**
 * Inserta un establecimiento.
 * @param {object} est
 * @param {{ query: Function }} [db] pool o cliente de una transacción
 */
export async function insertar(est, db = obtenerPool()) {
  const { rows } = await db.query(
    `INSERT INTO establecimientos
       (nombre, tipo, direccion, ubicacion, telefonos, servicios, es_24h, horario,
        fecha_verificacion, fuente, nivel_confianza, osm_id)
     VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, $7, $8, $9,
             $10, $11, $12, $13)
     RETURNING ${COLUMNAS}`,
    [
      est.nombre,
      est.tipo,
      est.direccion ?? null,
      est.lng,
      est.lat,
      est.telefonos ?? [],
      est.servicios ?? [],
      est.es24h ?? false,
      est.horario ? JSON.stringify(est.horario) : null,
      est.fechaVerificacion ?? null,
      est.fuente ?? 'campo',
      est.nivelConfianza ?? 'media',
      est.osmId ?? null,
    ],
  );
  return aEstablecimiento(rows[0]);
}

/**
 * Inserta o actualiza un establecimiento importado de OSM, identificado por `osm_id`.
 * Solo actualiza los registros cuya fuente sigue siendo `osm`: los datos verificados en
 * campo, por la institución o por la comunidad nunca se pisan. Tampoco reactiva los
 * registros dados de baja ni retrocede a una edición de OSM más antigua que la guardada
 * (los servidores de respaldo de Overpass pueden ir atrasados).
 *
 * @param {object} est establecimiento normalizado (ver `normalizarElemento`)
 * @param {{ query: Function }} [db]
 * @returns {Promise<'insertado' | 'actualizado' | 'omitido'>}
 */
export async function upsertDesdeOsm(est, db = obtenerPool()) {
  const { rows } = await db.query(
    `INSERT INTO establecimientos
       (nombre, tipo, direccion, ubicacion, telefonos, servicios, es_24h, horario,
        fecha_verificacion, fuente, nivel_confianza, osm_id)
     VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, $7, $8, $9,
             $10, 'osm', 'media', $11)
     ON CONFLICT (osm_id) DO UPDATE SET
       nombre = EXCLUDED.nombre,
       tipo = EXCLUDED.tipo,
       direccion = EXCLUDED.direccion,
       ubicacion = EXCLUDED.ubicacion,
       telefonos = EXCLUDED.telefonos,
       servicios = EXCLUDED.servicios,
       es_24h = EXCLUDED.es_24h,
       horario = EXCLUDED.horario,
       fecha_verificacion = EXCLUDED.fecha_verificacion,
       actualizado_en = now()
     WHERE establecimientos.fuente = 'osm'
       AND (establecimientos.fecha_verificacion IS NULL
            OR EXCLUDED.fecha_verificacion >= establecimientos.fecha_verificacion)
     RETURNING (xmax = 0) AS insertado`,
    [
      est.nombre,
      est.tipo,
      est.direccion,
      est.lng,
      est.lat,
      est.telefonos,
      est.servicios,
      est.es24h,
      est.horario ? JSON.stringify(est.horario) : null,
      est.fechaVerificacion,
      est.osmId,
    ],
  );
  if (rows.length === 0) return 'omitido';
  return rows[0].insertado ? 'insertado' : 'actualizado';
}

/**
 * Busca establecimientos con los filtros que resuelve la base de datos. La búsqueda por
 * nombre y el filtro «abierto ahora» se aplican después, en el servicio.
 *
 * @param {{ tipos?: string[], servicios?: string[], es24h?: boolean,
 *   bbox?: number[], incluirInactivos?: boolean }} filtros `bbox` es [sur, oeste, norte, este]
 * @param {{ query: Function }} [db]
 */
export async function buscar(filtros = {}, db = obtenerPool()) {
  const condiciones = [];
  const valores = [];
  const parametro = (valor) => `$${valores.push(valor)}`;

  if (!filtros.incluirInactivos) condiciones.push('activo');
  if (filtros.tipos?.length) condiciones.push(`tipo = ANY(${parametro(filtros.tipos)})`);
  // Debe ofrecer todos los servicios pedidos.
  if (filtros.servicios?.length) condiciones.push(`servicios @> ${parametro(filtros.servicios)}`);
  if (filtros.es24h !== undefined) condiciones.push(`es_24h = ${parametro(filtros.es24h)}`);
  if (filtros.bbox) {
    const [sur, oeste, norte, este] = filtros.bbox;
    const caja = `ST_MakeEnvelope(${parametro(oeste)}, ${parametro(sur)}, ${parametro(este)}, ${parametro(norte)}, 4326)`;
    // El operador sobre `geography` usa el índice pero es aproximado; el segundo es exacto.
    condiciones.push(`ubicacion && ${caja}::geography`, `ubicacion::geometry && ${caja}`);
  }

  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM establecimientos ${donde} ORDER BY nombre, id`,
    valores,
  );
  return rows.map(aEstablecimiento);
}

/**
 * @param {number} id
 * @param {{ query: Function }} [db]
 * @param {{ bloquear?: boolean }} [opciones] `bloquear` usa FOR UPDATE dentro de una transacción
 */
export async function obtenerPorId(id, db = obtenerPool(), { bloquear = false } = {}) {
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM establecimientos WHERE id = $1 ${bloquear ? 'FOR UPDATE' : ''}`,
    [id],
  );
  return aEstablecimiento(rows[0]);
}

/** Columna y conversión de cada campo editable de la API. */
const EDITABLES = {
  nombre: ['nombre'],
  tipo: ['tipo'],
  direccion: ['direccion'],
  telefonos: ['telefonos'],
  servicios: ['servicios'],
  es24h: ['es_24h'],
  horario: ['horario', (v) => (v ? JSON.stringify(v) : null)],
  fechaVerificacion: ['fecha_verificacion'],
  fuente: ['fuente'],
  nivelConfianza: ['nivel_confianza'],
  activo: ['activo'],
};

/**
 * Actualiza los campos indicados (los nombres desconocidos se ignoran).
 * `ubicacion` se envía como `{ lat, lng }`.
 * @param {number} id
 * @param {Record<string, unknown>} cambios
 * @param {{ query: Function }} [db]
 */
export async function actualizar(id, cambios, db = obtenerPool()) {
  const asignaciones = ['actualizado_en = now()'];
  const valores = [id];
  for (const [campo, valor] of Object.entries(cambios)) {
    if (campo === 'ubicacion') {
      valores.push(valor.lng, valor.lat);
      asignaciones.push(
        `ubicacion = ST_SetSRID(ST_MakePoint($${valores.length - 1}, $${valores.length}), 4326)::geography`,
      );
    } else if (EDITABLES[campo]) {
      const [columna, convertir = (v) => v] = EDITABLES[campo];
      valores.push(convertir(valor));
      asignaciones.push(`${columna} = $${valores.length}`);
    }
  }
  const { rows } = await db.query(
    `UPDATE establecimientos SET ${asignaciones.join(', ')} WHERE id = $1 RETURNING ${COLUMNAS}`,
    valores,
  );
  return aEstablecimiento(rows[0]);
}
