import { obtenerPool } from '../db/pool.js';

const aCambio = (f) => ({
  id: f.id,
  establecimientoId: f.establecimiento_id,
  campo: f.campo,
  valorAnterior: f.valor_anterior,
  valorNuevo: f.valor_nuevo,
  origen: { fuente: f.origen_fuente, reporteId: f.reporte_id, usuarioId: f.usuario_id },
  fecha: f.fecha,
});

/**
 * Registra un cambio de un campo de un establecimiento.
 * @param {{ establecimientoId: number, campo: string, valorAnterior: unknown, valorNuevo: unknown,
 *   fuente: string, reporteId?: number | null, usuarioId?: number | null }} cambio
 * @param {{ query: Function }} [db]
 */
export async function registrar(cambio, db = obtenerPool()) {
  await db.query(
    `INSERT INTO historial_cambios
       (establecimiento_id, campo, valor_anterior, valor_nuevo, origen_fuente, reporte_id, usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      cambio.establecimientoId,
      cambio.campo,
      JSON.stringify(cambio.valorAnterior ?? null),
      JSON.stringify(cambio.valorNuevo ?? null),
      cambio.fuente,
      cambio.reporteId ?? null,
      cambio.usuarioId ?? null,
    ],
  );
}

/** Cambios de un establecimiento, del más antiguo al más reciente. */
export async function porEstablecimiento(establecimientoId, db = obtenerPool()) {
  const { rows } = await db.query(
    'SELECT * FROM historial_cambios WHERE establecimiento_id = $1 ORDER BY id',
    [establecimientoId],
  );
  return rows.map(aCambio);
}

/** Cambios que produjo la aprobación de un reporte. */
export async function porReporte(reporteId, db = obtenerPool()) {
  const { rows } = await db.query(
    'SELECT * FROM historial_cambios WHERE reporte_id = $1 ORDER BY id',
    [reporteId],
  );
  return rows.map(aCambio);
}

/** Indica si el establecimiento tiene cambios posteriores al cambio indicado. */
export async function hayCambiosPosteriores(establecimientoId, idCambio, db = obtenerPool()) {
  const { rowCount } = await db.query(
    'SELECT 1 FROM historial_cambios WHERE establecimiento_id = $1 AND id > $2 LIMIT 1',
    [establecimientoId, idCambio],
  );
  return rowCount > 0;
}

export async function eliminarPorReporte(reporteId, db = obtenerPool()) {
  await db.query('DELETE FROM historial_cambios WHERE reporte_id = $1', [reporteId]);
}
