import { obtenerPool } from '../db/pool.js';

const COLUMNAS = `r.id, r.establecimiento_id, e.nombre AS establecimiento_nombre, r.tipo,
  r.datos_propuestos, r.comentario, r.estado, r.reportante_id, r.moderador_id,
  r.comentario_moderacion, r.creado_en, r.resuelto_en`;

const aReporte = (f) =>
  f && {
    id: f.id,
    establecimientoId: f.establecimiento_id,
    establecimientoNombre: f.establecimiento_nombre,
    tipo: f.tipo,
    datos: f.datos_propuestos,
    comentario: f.comentario,
    estado: f.estado,
    reportanteId: f.reportante_id,
    moderadorId: f.moderador_id,
    comentarioModeracion: f.comentario_moderacion,
    creadoEn: f.creado_en,
    resueltoEn: f.resuelto_en,
  };

/**
 * @param {{ establecimientoId: number, tipo: string, datos: object, comentario?: string,
 *   reportanteId?: number | null }} reporte
 */
export async function crear(reporte, db = obtenerPool()) {
  const { rows } = await db.query(
    `INSERT INTO reportes (establecimiento_id, tipo, datos_propuestos, comentario, reportante_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [
      reporte.establecimientoId,
      reporte.tipo,
      JSON.stringify(reporte.datos),
      reporte.comentario || null,
      reporte.reportanteId ?? null,
    ],
  );
  return obtenerPorId(rows[0].id, db);
}

export async function obtenerPorId(id, db = obtenerPool(), { bloquear = false } = {}) {
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM reportes r JOIN establecimientos e ON e.id = r.establecimiento_id
     WHERE r.id = $1 ${bloquear ? 'FOR UPDATE OF r' : ''}`,
    [id],
  );
  return aReporte(rows[0]);
}

/**
 * Reportes en un estado. Los pendientes salen en orden de llegada (el más antiguo primero);
 * los resueltos, del más reciente al más antiguo.
 */
export async function listar({ estado, limite }, db = obtenerPool()) {
  const orden = estado === 'pendiente' ? 'r.creado_en, r.id' : 'r.resuelto_en DESC, r.id DESC';
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM reportes r JOIN establecimientos e ON e.id = r.establecimiento_id
     WHERE r.estado = $1 ORDER BY ${orden} LIMIT $2`,
    [estado, limite],
  );
  return rows.map(aReporte);
}

export async function contarPendientes(db = obtenerPool()) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS total FROM reportes WHERE estado = 'pendiente'`,
  );
  return rows[0].total;
}

/** Marca un reporte como aprobado o rechazado. */
export async function resolver(id, { estado, moderadorId, comentario }, db = obtenerPool()) {
  await db.query(
    `UPDATE reportes SET estado = $2, moderador_id = $3, comentario_moderacion = $4,
       resuelto_en = now() WHERE id = $1`,
    [id, estado, moderadorId, comentario || null],
  );
  return obtenerPorId(id, db);
}

/** Devuelve un reporte resuelto a la cola de pendientes. */
export async function reabrir(id, db = obtenerPool()) {
  await db.query(
    `UPDATE reportes SET estado = 'pendiente', moderador_id = NULL, comentario_moderacion = NULL,
       resuelto_en = NULL WHERE id = $1`,
    [id],
  );
  return obtenerPorId(id, db);
}

/**
 * Último reporte aprobado de disponibilidad por establecimiento activo y medicamento (F1.7),
 * del más reciente al más antiguo.
 * @returns {Promise<{ establecimientoId: number, establecimientoNombre: string,
 *   medicamento: string, disponible: boolean, fecha: Date }[]>}
 */
export async function disponibilidadAprobada(db = obtenerPool()) {
  const { rows } = await db.query(
    `SELECT DISTINCT ON (r.establecimiento_id, lower(r.datos_propuestos->>'medicamento'))
       r.establecimiento_id, e.nombre, r.datos_propuestos->>'medicamento' AS medicamento,
       (r.datos_propuestos->>'disponible')::boolean AS disponible, r.resuelto_en
     FROM reportes r JOIN establecimientos e ON e.id = r.establecimiento_id
     WHERE r.tipo = 'disponibilidad_medicamento' AND r.estado = 'aprobado' AND e.activo
     ORDER BY r.establecimiento_id, lower(r.datos_propuestos->>'medicamento'), r.resuelto_en DESC`,
  );
  return rows.map((f) => ({
    establecimientoId: f.establecimiento_id,
    establecimientoNombre: f.nombre,
    medicamento: f.medicamento,
    disponible: f.disponible,
    fecha: f.resuelto_en,
  }));
}
