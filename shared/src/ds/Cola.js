/**
 * Cola FIFO (primero en entrar, primero en salir) sobre una lista enlazada simple.
 * Encolar y desencolar cuestan O(1).
 *
 * Uso en el proyecto: cola de moderación de reportes en orden de llegada (F1.13).
 * @template T
 */
export class Cola {
  #frente = null;
  #final = null;
  #tamano = 0;

  /** @param {Iterable<T>} [elementos] elementos iniciales, en orden de llegada */
  constructor(elementos = []) {
    for (const e of elementos) this.encolar(e);
  }

  /** Agrega un elemento al final. */
  encolar(valor) {
    const nodo = { valor, siguiente: null };
    if (this.#final) this.#final.siguiente = nodo;
    else this.#frente = nodo;
    this.#final = nodo;
    this.#tamano += 1;
    return this;
  }

  /** Quita y devuelve el elemento del frente, o `undefined` si la cola está vacía. */
  desencolar() {
    if (!this.#frente) return undefined;
    const { valor } = this.#frente;
    this.#frente = this.#frente.siguiente;
    if (!this.#frente) this.#final = null;
    this.#tamano -= 1;
    return valor;
  }

  /** Devuelve el elemento del frente sin quitarlo. */
  frente() {
    return this.#frente?.valor;
  }

  get tamano() {
    return this.#tamano;
  }

  estaVacia() {
    return this.#tamano === 0;
  }

  *[Symbol.iterator]() {
    for (let n = this.#frente; n; n = n.siguiente) yield n.valor;
  }

  /** Devuelve los elementos en orden de salida. */
  aArreglo() {
    return [...this];
  }
}
