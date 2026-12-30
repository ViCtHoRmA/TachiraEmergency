/**
 * Cola de prioridad implementada con un montículo binario (heap) sobre un arreglo.
 * Insertar y extraer cuestan O(log n); consultar la cima cuesta O(1).
 * Por defecto es un montículo mínimo: sale primero el elemento con menor prioridad numérica.
 *
 * Uso en el proyecto: obtener los N servicios más cercanos en la vista de emergencia (F1.20).
 * @template T
 */
export class ColaPrioridad {
  #monticulo = [];
  #comparar;

  /**
   * @param {(a: T, b: T) => number} [comparar] negativo si `a` debe salir antes que `b`
   */
  constructor(comparar = (a, b) => a - b) {
    this.#comparar = comparar;
  }

  #intercambiar(i, j) {
    [this.#monticulo[i], this.#monticulo[j]] = [this.#monticulo[j], this.#monticulo[i]];
  }

  #subir(i) {
    while (i > 0) {
      const padre = (i - 1) >> 1;
      if (this.#comparar(this.#monticulo[i], this.#monticulo[padre]) >= 0) break;
      this.#intercambiar(i, padre);
      i = padre;
    }
  }

  #bajar(i) {
    const n = this.#monticulo.length;
    for (;;) {
      const izq = 2 * i + 1;
      const der = izq + 1;
      let menor = i;
      if (izq < n && this.#comparar(this.#monticulo[izq], this.#monticulo[menor]) < 0) menor = izq;
      if (der < n && this.#comparar(this.#monticulo[der], this.#monticulo[menor]) < 0) menor = der;
      if (menor === i) return;
      this.#intercambiar(i, menor);
      i = menor;
    }
  }

  insertar(valor) {
    this.#monticulo.push(valor);
    this.#subir(this.#monticulo.length - 1);
    return this;
  }

  /** Quita y devuelve el elemento de mayor prioridad, o `undefined` si está vacía. */
  extraer() {
    if (this.#monticulo.length === 0) return undefined;
    const cima = this.#monticulo[0];
    const ultimo = this.#monticulo.pop();
    if (this.#monticulo.length > 0) {
      this.#monticulo[0] = ultimo;
      this.#bajar(0);
    }
    return cima;
  }

  /** Devuelve el elemento de mayor prioridad sin quitarlo. */
  cima() {
    return this.#monticulo[0];
  }

  get tamano() {
    return this.#monticulo.length;
  }

  estaVacia() {
    return this.#monticulo.length === 0;
  }
}

/**
 * Devuelve los `n` elementos con menor valor de `clave`, ordenados de menor a mayor.
 * Mantiene un montículo máximo de tamaño `n`, por lo que cuesta O(m log n) para m elementos
 * en lugar de ordenar toda la colección.
 * @template T
 * @param {Iterable<T>} elementos
 * @param {number} n
 * @param {(elemento: T) => number} clave
 * @returns {T[]}
 */
export function nMenores(elementos, n, clave) {
  if (!(n > 0)) return [];
  const monticulo = new ColaPrioridad((a, b) => b.k - a.k);
  for (const valor of elementos) {
    const k = clave(valor);
    if (!Number.isFinite(k)) continue;
    if (monticulo.tamano < n) monticulo.insertar({ k, valor });
    else if (k < monticulo.cima().k) {
      monticulo.extraer();
      monticulo.insertar({ k, valor });
    }
  }
  const resultado = [];
  while (!monticulo.estaVacia()) resultado.push(monticulo.extraer().valor);
  return resultado.reverse();
}
