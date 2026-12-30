import { ListaEnlazada, calcularEstado, normalizarTexto } from '@tachira/shared';
import { transaccion } from '../db/pool.js';
import { noEncontrado } from '../errores.js';
import * as repo from '../repositories/establecimientos.js';
import * as historial from '../repositories/historial.js';

const ABIERTOS = ['abierto', '24_horas'];

/** Añade el estado calculado en el momento de la consulta. */
const conEstado = (est, ahora) => ({ ...est, estado: calcularEstado(est, ahora) });

/** Copia con las claves de los objetos ordenadas (JSONB no conserva el orden de las claves). */
function canonico(valor) {
  if (Array.isArray(valor)) return valor.map(canonico);
  if (valor && typeof valor === 'object' && !(valor instanceof Date)) {
    return Object.fromEntries(
      Object.keys(valor)
        .sort()
        .map((clave) => [clave, canonico(valor[clave])]),
    );
  }
  return valor ?? null;
}

const iguales = (a, b) => JSON.stringify(canonico(a)) === JSON.stringify(canonico(b));

/** Valor de un campo tal como se guarda en el historial (la ubicación, como `{ lat, lng }`). */
const valorDe = (est, campo) =>
  campo === 'ubicacion' ? { lat: est.lat, lng: est.lng } : est[campo];

/** Convierte `lat`/`lng` sueltos en el campo compuesto `ubicacion`. */
function conUbicacion({ lat, lng, ...resto }) {
  return lat === undefined ? resto : { ...resto, ubicacion: { lat, lng } };
}

/**
 * Lista establecimientos. La base de datos resuelve tipo, servicios, 24 horas y bbox; la
 * búsqueda por nombre (sin tildes ni mayúsculas) y «abierto ahora» se resuelven aquí con el
 * mismo código que usa el cliente sin conexión.
 *
 * @param {object} filtros consulta validada por `esquemas/establecimientos.consultaListado`
 * @param {Date} [ahora]
 * @returns {Promise<{ total: number, datos: object[] }>}
 */
export async function listar(filtros, ahora = new Date()) {
  let lista = await repo.buscar({
    tipos: filtros.tipo,
    servicios: filtros.servicio,
    es24h: filtros.es24h,
    bbox: filtros.bbox,
    incluirInactivos: filtros.incluirInactivos,
  });
  lista = lista.map((est) => conEstado(est, ahora));

  const terminos = normalizarTexto(filtros.q).split(' ').filter(Boolean);
  if (terminos.length) {
    lista = lista.filter((est) => {
      const nombre = normalizarTexto(est.nombre);
      return terminos.every((t) => nombre.includes(t));
    });
  }
  if (filtros.abierto !== undefined) {
    lista = lista.filter((est) => ABIERTOS.includes(est.estado.codigo) === filtros.abierto);
  }

  const { limite = lista.length, desplazamiento = 0 } = filtros;
  return { total: lista.length, datos: lista.slice(desplazamiento, desplazamiento + limite) };
}

/**
 * @param {number} id
 * @param {{ incluirInactivos?: boolean, ahora?: Date }} [opciones]
 */
export async function obtener(id, { incluirInactivos = false, ahora = new Date() } = {}) {
  const est = await repo.obtenerPorId(id);
  if (!est || (!est.activo && !incluirInactivos)) throw noEncontrado('Establecimiento');
  return conEstado(est, ahora);
}

/**
 * Aplica cambios a un establecimiento dentro de una transacción y registra en el historial
 * cada campo que realmente cambió. Si no cambia nada, tampoco cambia la fuente.
 *
 * @param {import('pg').PoolClient} cliente
 * @param {number} id
 * @param {Record<string, unknown>} cambios campos de la API; la ubicación, como `ubicacion`
 * @param {{ fuente: string, usuarioId?: number | null, reporteId?: number | null }} origen
 * @returns {Promise<object>} el establecimiento actualizado
 */
export async function aplicarCambios(cliente, id, cambios, origen) {
  const actual = await repo.obtenerPorId(id, cliente, { bloquear: true });
  if (!actual) throw noEncontrado('Establecimiento');

  const reales = Object.fromEntries(
    Object.entries(cambios).filter(([campo, valor]) => !iguales(valorDe(actual, campo), valor)),
  );
  if (Object.keys(reales).length === 0) return actual;
  // Un cambio real convierte el dato en uno de la fuente que lo origina, salvo que se indique otra.
  if (cambios.fuente === undefined && actual.fuente !== origen.fuente)
    reales.fuente = origen.fuente;

  const actualizado = await repo.actualizar(id, reales, cliente);
  for (const campo of Object.keys(reales)) {
    await historial.registrar(
      {
        establecimientoId: id,
        campo,
        valorAnterior: valorDe(actual, campo),
        valorNuevo: valorDe(actualizado, campo),
        ...origen,
      },
      cliente,
    );
  }
  return actualizado;
}

/** Alta hecha por un administrador: por defecto, dato de campo recién verificado. */
export async function crear(datos, usuarioId, ahora = new Date()) {
  return transaccion(async (cliente) => {
    const est = await repo.insertar(
      { fuente: 'campo', nivelConfianza: 'alta', fechaVerificacion: ahora, ...datos },
      cliente,
    );
    await historial.registrar(
      {
        establecimientoId: est.id,
        campo: 'alta',
        valorAnterior: null,
        valorNuevo: est.nombre,
        fuente: est.fuente,
        usuarioId,
      },
      cliente,
    );
    return conEstado(est, ahora);
  });
}

/**
 * Edición hecha por un administrador. Si cambia algo y no indica otra fuente, el dato pasa a
 * ser de campo: así una reimportación de OSM no pisa la corrección.
 */
export async function editar(id, datos, usuarioId, ahora = new Date()) {
  const est = await transaccion((cliente) =>
    aplicarCambios(cliente, id, conUbicacion(datos), { fuente: 'campo', usuarioId }),
  );
  return conEstado(est, ahora);
}

/** Baja lógica: el establecimiento deja de aparecer en el directorio. */
export const darDeBaja = (id, usuarioId) => editar(id, { activo: false }, usuarioId);

/** «Marcar como verificado»: fuente `campo`, confianza alta y fecha de hoy. */
export function marcarVerificado(id, usuarioId, ahora = new Date()) {
  return editar(
    id,
    { fuente: 'campo', nivelConfianza: 'alta', fechaVerificacion: ahora.toISOString() },
    usuarioId,
    ahora,
  );
}

/**
 * Historial de cambios de un establecimiento, del más reciente al más antiguo. Se arma con
 * la lista enlazada propia: cada cambio se inserta al inicio en O(1), así que el más
 * reciente queda siempre primero.
 */
export async function historialDe(id, { incluirInactivos = false } = {}) {
  const est = await repo.obtenerPorId(id);
  if (!est || (!est.activo && !incluirInactivos)) throw noEncontrado('Establecimiento');
  const lista = new ListaEnlazada();
  for (const cambio of await historial.porEstablecimiento(id)) lista.agregarAlInicio(cambio);
  return [...lista];
}
