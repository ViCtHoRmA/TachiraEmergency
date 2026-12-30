import { SERVICIOS, TIPOS_ESTABLECIMIENTO } from '../constantes.js';
import { nMenores } from '../ds/ColaPrioridad.js';
import { TablaHash } from '../ds/TablaHash.js';
import { Trie } from '../ds/Trie.js';
import { calcularEstado } from '../estado/calcularEstado.js';
import { distanciaMetros } from '../geo/haversine.js';
import { palabras } from '../texto/normalizar.js';

/**
 * Índice en memoria del directorio. Funciona igual con datos recién descargados que con
 * los guardados en el dispositivo, así que la búsqueda no necesita conexión.
 *
 * - **Trie:** cada palabra del nombre apunta a los ids que la contienen (búsqueda por prefijo).
 * - **Tabla hash:** acceso por id en O(1) para abrir una ficha o resaltar un marcador.
 */
export class IndiceDirectorio {
  #trie = new Trie();
  #porId = new TablaHash();
  #lista;

  /** @param {object[]} establecimientos */
  constructor(establecimientos = []) {
    this.#lista = establecimientos;
    for (const est of establecimientos) {
      this.#porId.establecer(est.id, est);
      for (const palabra of palabras(est.nombre)) this.#trie.insertar(palabra, est.id);
    }
  }

  get tamano() {
    return this.#porId.tamano;
  }

  /** @returns {object[]} todos los establecimientos, en el orden original */
  todos() {
    return this.#lista;
  }

  /** @returns {object | undefined} */
  obtener(id) {
    return this.#porId.obtener(Number(id));
  }

  /**
   * Ids de los establecimientos cuyo nombre contiene, para **cada** término de la consulta,
   * alguna palabra que empiece por él. No distingue tildes ni mayúsculas (F1.6).
   * @param {string} consulta
   * @returns {Set<number> | null} `null` si la consulta está vacía (no filtra)
   */
  buscarIds(consulta) {
    const terminos = palabras(consulta);
    if (terminos.length === 0) return null;
    let ids = null;
    for (const termino of terminos) {
      const coincidencias = new Set(this.#trie.buscarPorPrefijo(termino));
      ids = ids ? new Set([...ids].filter((id) => coincidencias.has(id))) : coincidencias;
      if (ids.size === 0) break;
    }
    return ids;
  }

  /** Establecimientos que coinciden con la consulta (todos si está vacía). */
  buscar(consulta) {
    const ids = this.buscarIds(consulta);
    return ids ? this.#lista.filter((est) => ids.has(est.id)) : this.#lista;
  }
}

/**
 * Filtros del directorio (F1.3 a F1.6). Todos se combinan con «y»; dentro de `tipos` basta
 * con coincidir con uno, y en `servicios` hay que ofrecerlos todos.
 * @typedef {{ tipos: string[], servicios: string[], abierto: boolean, es24h: boolean, q: string }} Filtros
 */

/** @returns {Filtros} */
export const filtrosVacios = () => ({
  tipos: [],
  servicios: [],
  abierto: false,
  es24h: false,
  q: '',
});

/** Indica si hay algún filtro activo. */
export function hayFiltros(filtros) {
  return Boolean(
    filtros.tipos.length ||
    filtros.servicios.length ||
    filtros.abierto ||
    filtros.es24h ||
    filtros.q.trim(),
  );
}

const ABIERTOS = ['abierto', '24_horas'];

/**
 * Aplica los filtros y añade a cada resultado su `estado` calculado en este momento.
 * @param {IndiceDirectorio} indice
 * @param {Filtros} filtros
 * @param {Date} [ahora]
 * @returns {object[]}
 */
export function filtrarDirectorio(indice, filtros, ahora = new Date()) {
  const resultado = [];
  for (const est of indice.buscar(filtros.q)) {
    if (filtros.tipos.length && !filtros.tipos.includes(est.tipo)) continue;
    if (!filtros.servicios.every((s) => est.servicios?.includes(s))) continue;
    if (filtros.es24h && !est.es24h) continue;
    const estado = calcularEstado(est, ahora);
    if (filtros.abierto && !ABIERTOS.includes(estado.codigo)) continue;
    resultado.push({ ...est, estado });
  }
  return resultado;
}

/**
 * Añade la distancia desde `origen` y ordena del más cercano al más lejano (F1.2).
 * El cálculo se hace en el dispositivo (F1.8).
 * @param {object[]} establecimientos
 * @param {{ lat: number, lng: number }} origen
 */
export function ordenarPorDistancia(establecimientos, origen) {
  return establecimientos
    .map((est) => ({ ...est, distancia: distanciaMetros(origen, est) }))
    .sort((a, b) => a.distancia - b.distancia || a.nombre.localeCompare(b.nombre, 'es'));
}

/**
 * Los `n` establecimientos más cercanos que cumplen una condición, con su distancia y
 * estado. Usa un montículo de tamaño `n` en lugar de ordenar todo el directorio (F1.20).
 * @param {Iterable<object>} establecimientos
 * @param {{ lat: number, lng: number }} origen
 * @param {{ n?: number, condicion?: (est: object) => boolean, ahora?: Date }} [opciones]
 */
export function masCercanos(
  establecimientos,
  origen,
  { n = 3, condicion = () => true, ahora = new Date() } = {},
) {
  const candidatos = [];
  for (const est of establecimientos) {
    if (condicion(est)) candidatos.push({ ...est, distancia: distanciaMetros(origen, est) });
  }
  return nMenores(candidatos, n, (est) => est.distancia).map((est) => ({
    ...est,
    estado: calcularEstado(est, ahora),
  }));
}

/** Grupos de la vista de emergencia (F1.20). */
export const GRUPOS_EMERGENCIA = Object.freeze([
  {
    clave: 'urgencias',
    titulo: 'Urgencias',
    condicion: (est) => est.servicios?.includes('urgencias'),
  },
  { clave: 'bomberos', titulo: 'Bomberos', condicion: (est) => est.tipo === 'bomberos' },
  {
    clave: 'banco_sangre',
    titulo: 'Banco de sangre',
    condicion: (est) => est.servicios?.includes('banco_sangre'),
  },
]);

/**
 * Para cada grupo de emergencia, los `n` establecimientos más cercanos.
 * @returns {{ clave: string, titulo: string, establecimientos: object[] }[]}
 */
export function vistaDeEmergencia(establecimientos, origen, { n = 3, ahora = new Date() } = {}) {
  return GRUPOS_EMERGENCIA.map(({ clave, titulo, condicion }) => ({
    clave,
    titulo,
    establecimientos: masCercanos(establecimientos, origen, { n, condicion, ahora }),
  }));
}

const lista = (valor, permitidos) =>
  [...new Set((valor ?? '').split(',').map((v) => v.trim()))].filter((v) => permitidos.includes(v));

/**
 * Lee los filtros de la cadena de consulta de la URL; ignora los valores desconocidos.
 * @param {URLSearchParams | string} consulta
 * @returns {Filtros}
 */
export function filtrosDesdeUrl(consulta) {
  const p = new URLSearchParams(consulta);
  return {
    tipos: lista(p.get('tipo'), TIPOS_ESTABLECIMIENTO),
    servicios: lista(p.get('servicio'), SERVICIOS),
    abierto: p.get('abierto') === '1',
    es24h: p.get('24h') === '1',
    q: p.get('q') ?? '',
  };
}

/**
 * Convierte los filtros en la cadena de consulta de la URL (solo los activos).
 * @param {Filtros} filtros
 * @returns {string} sin el «?» inicial
 */
export function filtrosAUrl(filtros) {
  const p = new URLSearchParams();
  if (filtros.tipos.length) p.set('tipo', filtros.tipos.join(','));
  if (filtros.servicios.length) p.set('servicio', filtros.servicios.join(','));
  if (filtros.abierto) p.set('abierto', '1');
  if (filtros.es24h) p.set('24h', '1');
  if (filtros.q.trim()) p.set('q', filtros.q);
  return p.toString();
}
