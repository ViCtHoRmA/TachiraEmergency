import { Cola } from '@tachira/shared';
import { transaccion } from '../db/pool.js';
import { conflicto, ErrorHttp, noEncontrado } from '../errores.js';
import * as establecimientos from '../repositories/establecimientos.js';
import * as historial from '../repositories/historial.js';
import * as reportes from '../repositories/reportes.js';
import { aplicarCambios } from './establecimientos.js';

/**
 * Recibe un reporte de la comunidad (con o sin cuenta). Queda pendiente de moderación.
 * @param {{ establecimientoId: number, tipo: string, datos: object, comentario?: string }} reporte
 * @param {number | null} [reportanteId]
 */
export async function crearReporte(reporte, reportanteId = null) {
  const est = await establecimientos.obtenerPorId(reporte.establecimientoId);
  if (!est?.activo) throw noEncontrado('Establecimiento');
  return reportes.crear({ ...reporte, reportanteId });
}

/**
 * Cola de moderación (F1.13). Los reportes pendientes se encolan en orden de llegada en la
 * cola FIFO propia: el moderador siempre atiende primero el `frente`.
 * @returns {Promise<Cola>}
 */
export async function colaDeModeracion(limite = 50) {
  const cola = new Cola();
  for (const reporte of await reportes.listar({ estado: 'pendiente', limite }))
    cola.encolar(reporte);
  return cola;
}

export async function listarReportes({ estado, limite }) {
  if (estado !== 'pendiente') {
    const datos = await reportes.listar({ estado, limite });
    return { total: datos.length, datos };
  }
  const cola = await colaDeModeracion(limite);
  return { total: await reportes.contarPendientes(), datos: cola.aArreglo() };
}

/** El reporte que toca atender (el más antiguo), o `null` si la cola está vacía. */
export async function siguienteReporte() {
  const cola = await colaDeModeracion(1);
  return cola.frente() ?? null;
}

/**
 * Cambios que produce aprobar un reporte, según su tipo.
 * Los reportes de disponibilidad de medicamentos no modifican el establecimiento.
 */
export function cambiosDelReporte(reporte, establecimiento, ahora) {
  const { datos } = reporte;
  let cambios;
  switch (reporte.tipo) {
    case 'cerrado':
      cambios = { activo: false };
      break;
    case 'horario_cambiado':
      cambios = datos.es24h
        ? { es24h: true, horario: null }
        : { es24h: false, horario: datos.horario };
      break;
    case 'numero_incorrecto':
      cambios = { telefonos: datos.telefonos };
      break;
    case 'servicio_nuevo':
      cambios = { servicios: [...new Set([...establecimiento.servicios, datos.servicio])] };
      break;
    case 'servicio_inexistente':
      cambios = { servicios: establecimiento.servicios.filter((s) => s !== datos.servicio) };
      break;
    default:
      return {};
  }
  // Aprobar un reporte convierte el dato en verificado por la comunidad (F1.13).
  return { ...cambios, fuente: 'comunidad', fechaVerificacion: ahora.toISOString() };
}

async function pendienteBloqueado(cliente, id) {
  const reporte = await reportes.obtenerPorId(id, cliente, { bloquear: true });
  if (!reporte) throw noEncontrado('Reporte');
  if (reporte.estado !== 'pendiente') throw conflicto('El reporte ya fue resuelto');
  return reporte;
}

/** Aprueba un reporte: aplica el cambio y lo deja registrado en el historial. */
export function aprobar(id, moderadorId, comentario, ahora = new Date()) {
  return transaccion(async (cliente) => {
    const reporte = await pendienteBloqueado(cliente, id);
    const est = await establecimientos.obtenerPorId(reporte.establecimientoId, cliente, {
      bloquear: true,
    });
    await aplicarCambios(cliente, est.id, cambiosDelReporte(reporte, est, ahora), {
      fuente: 'comunidad',
      reporteId: id,
      usuarioId: moderadorId,
    });
    return reportes.resolver(id, { estado: 'aprobado', moderadorId, comentario }, cliente);
  });
}

/** Rechaza un reporte sin tocar el establecimiento. */
export function rechazar(id, moderadorId, comentario) {
  return transaccion(async (cliente) => {
    await pendienteBloqueado(cliente, id);
    return reportes.resolver(id, { estado: 'rechazado', moderadorId, comentario }, cliente);
  });
}

/**
 * Deshace la resolución de un reporte: vuelve a la cola y, si se había aprobado, se
 * restauran los valores anteriores. No se puede deshacer si el establecimiento cambió
 * después, porque se perderían esos cambios.
 */
export function deshacer(id) {
  return transaccion(async (cliente) => {
    const reporte = await reportes.obtenerPorId(id, cliente, { bloquear: true });
    if (!reporte) throw noEncontrado('Reporte');
    if (reporte.estado === 'pendiente') throw conflicto('El reporte todavía no fue resuelto');

    const cambios = await historial.porReporte(id, cliente);
    if (cambios.length > 0) {
      await establecimientos.obtenerPorId(reporte.establecimientoId, cliente, { bloquear: true });
      const ultimo = cambios[cambios.length - 1].id;
      if (await historial.hayCambiosPosteriores(reporte.establecimientoId, ultimo, cliente)) {
        throw new ErrorHttp(
          409,
          'CONFLICTO',
          'El establecimiento cambió después de esta aprobación; ya no se puede deshacer',
        );
      }
      const anteriores = Object.fromEntries(cambios.map((c) => [c.campo, c.valorAnterior]));
      await establecimientos.actualizar(reporte.establecimientoId, anteriores, cliente);
      await historial.eliminarPorReporte(id, cliente);
    }
    return reportes.reabrir(id, cliente);
  });
}
