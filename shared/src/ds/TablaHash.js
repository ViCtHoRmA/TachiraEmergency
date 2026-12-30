const CARGA_MAXIMA = 0.75;

/** Hash FNV-1a de 32 bits sobre la representación en texto de la clave. */
function hash(clave) {
  const texto = String(clave);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Tabla hash con encadenamiento separado y redimensionamiento automático.
 * Insertar, obtener y eliminar cuestan O(1) en promedio.
 * Las claves se comparan por su representación en texto (`1` y `'1'` son la misma clave).
 *
 * Uso en el proyecto: índice en memoria de establecimientos por id, por tipo y por servicio,
 * para filtrar en el cliente sin consultar al servidor (también sin conexión).
 * @template V
 */
export class TablaHash {
  #cubetas;
  #tamano = 0;

  constructor(capacidadInicial = 16) {
    this.#cubetas = Array.from({ length: Math.max(1, capacidadInicial) }, () => []);
  }

  #cubeta(clave) {
    return this.#cubetas[hash(clave) % this.#cubetas.length];
  }

  #redimensionar() {
    const anteriores = this.#cubetas;
    this.#cubetas = Array.from({ length: anteriores.length * 2 }, () => []);
    for (const cubeta of anteriores) {
      for (const par of cubeta) this.#cubeta(par[0]).push(par);
    }
  }

  /** Inserta o reemplaza el valor asociado a la clave. */
  establecer(clave, valor) {
    const k = String(clave);
    const cubeta = this.#cubeta(k);
    const par = cubeta.find((p) => p[0] === k);
    if (par) {
      par[1] = valor;
      return this;
    }
    cubeta.push([k, valor]);
    this.#tamano += 1;
    if (this.#tamano / this.#cubetas.length > CARGA_MAXIMA) this.#redimensionar();
    return this;
  }

  /** @returns {V | undefined} */
  obtener(clave) {
    const k = String(clave);
    return this.#cubeta(k).find((p) => p[0] === k)?.[1];
  }

  tiene(clave) {
    const k = String(clave);
    return this.#cubeta(k).some((p) => p[0] === k);
  }

  /** @returns {boolean} `true` si la clave existía */
  eliminar(clave) {
    const k = String(clave);
    const cubeta = this.#cubeta(k);
    const i = cubeta.findIndex((p) => p[0] === k);
    if (i === -1) return false;
    cubeta.splice(i, 1);
    this.#tamano -= 1;
    return true;
  }

  get tamano() {
    return this.#tamano;
  }

  /** Número de cubetas (útil para comprobar el redimensionamiento). */
  get capacidad() {
    return this.#cubetas.length;
  }

  *entradas() {
    for (const cubeta of this.#cubetas) for (const par of cubeta) yield [par[0], par[1]];
  }

  claves() {
    return [...this.entradas()].map(([k]) => k);
  }

  valores() {
    return [...this.entradas()].map(([, v]) => v);
  }

  vaciar() {
    this.#cubetas = Array.from({ length: 16 }, () => []);
    this.#tamano = 0;
  }
}
