/**
 * Lista enlazada simple con referencia a la cabeza y a la cola.
 * Insertar al inicio o al final cuesta O(1); recorrerla cuesta O(n).
 *
 * Uso en el proyecto: historial de cambios de un establecimiento (F1.14). Cada cambio
 * nuevo se inserta al inicio, de modo que el recorrido va del más reciente al más antiguo.
 * @template T
 */
export class ListaEnlazada {
  #cabeza = null;
  #cola = null;
  #tamano = 0;

  /** @param {Iterable<T>} [elementos] */
  constructor(elementos = []) {
    for (const e of elementos) this.agregarAlFinal(e);
  }

  agregarAlInicio(valor) {
    const nodo = { valor, siguiente: this.#cabeza };
    this.#cabeza = nodo;
    if (!this.#cola) this.#cola = nodo;
    this.#tamano += 1;
    return this;
  }

  agregarAlFinal(valor) {
    const nodo = { valor, siguiente: null };
    if (this.#cola) this.#cola.siguiente = nodo;
    else this.#cabeza = nodo;
    this.#cola = nodo;
    this.#tamano += 1;
    return this;
  }

  /** Quita y devuelve el primer elemento. */
  quitarPrimero() {
    if (!this.#cabeza) return undefined;
    const { valor } = this.#cabeza;
    this.#cabeza = this.#cabeza.siguiente;
    if (!this.#cabeza) this.#cola = null;
    this.#tamano -= 1;
    return valor;
  }

  /**
   * Quita el primer elemento que cumple el predicado.
   * @param {(valor: T) => boolean} predicado
   * @returns {T | undefined} el elemento quitado
   */
  quitar(predicado) {
    let anterior = null;
    for (let n = this.#cabeza; n; anterior = n, n = n.siguiente) {
      if (!predicado(n.valor)) continue;
      if (anterior) anterior.siguiente = n.siguiente;
      else this.#cabeza = n.siguiente;
      if (n === this.#cola) this.#cola = anterior;
      this.#tamano -= 1;
      return n.valor;
    }
    return undefined;
  }

  /** @param {(valor: T) => boolean} predicado */
  buscar(predicado) {
    for (const v of this) if (predicado(v)) return v;
    return undefined;
  }

  primero() {
    return this.#cabeza?.valor;
  }

  ultimo() {
    return this.#cola?.valor;
  }

  get tamano() {
    return this.#tamano;
  }

  estaVacia() {
    return this.#tamano === 0;
  }

  *[Symbol.iterator]() {
    for (let n = this.#cabeza; n; n = n.siguiente) yield n.valor;
  }

  aArreglo() {
    return [...this];
  }
}
