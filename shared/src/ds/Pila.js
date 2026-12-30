/**
 * Pila LIFO (último en entrar, primero en salir). Apilar y desapilar cuestan O(1).
 *
 * Uso en el proyecto: deshacer la última acción de moderación.
 * @template T
 */
export class Pila {
  #elementos = [];
  #capacidad;

  /**
   * @param {number} [capacidad] máximo de elementos; al superarlo se descarta el más antiguo.
   */
  constructor(capacidad = Infinity) {
    if (!(capacidad > 0)) throw new RangeError('La capacidad debe ser mayor que cero');
    this.#capacidad = capacidad;
  }

  apilar(valor) {
    this.#elementos.push(valor);
    if (this.#elementos.length > this.#capacidad) this.#elementos.shift();
    return this;
  }

  /** Quita y devuelve el elemento de la cima, o `undefined` si está vacía. */
  desapilar() {
    return this.#elementos.pop();
  }

  /** Devuelve el elemento de la cima sin quitarlo. */
  cima() {
    return this.#elementos[this.#elementos.length - 1];
  }

  get tamano() {
    return this.#elementos.length;
  }

  estaVacia() {
    return this.#elementos.length === 0;
  }

  vaciar() {
    this.#elementos = [];
  }

  /** Devuelve los elementos desde la cima hasta la base. */
  aArreglo() {
    return [...this.#elementos].reverse();
  }
}
