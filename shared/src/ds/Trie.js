import { TablaHash } from './TablaHash.js';

function crearNodo() {
  return { hijos: new TablaHash(4), valores: [] };
}

/**
 * Árbol de prefijos (trie). Cada nodo representa un carácter; los valores se guardan
 * en el nodo donde termina la palabra. Buscar un prefijo de longitud k cuesta O(k)
 * más el recorrido del subárbol que cuelga de él.
 *
 * Uso en el proyecto: búsqueda por prefijo del nombre del establecimiento (F1.6) y del
 * medicamento (F1.7). Las palabras se insertan ya normalizadas (sin tildes ni mayúsculas).
 * @template V
 */
export class Trie {
  #raiz = crearNodo();
  #palabras = 0;

  /**
   * Asocia un valor a una palabra. Una misma palabra puede tener varios valores.
   * @param {string} palabra
   * @param {V} valor
   */
  insertar(palabra, valor) {
    if (!palabra) return this;
    let nodo = this.#raiz;
    for (const c of palabra) {
      let hijo = nodo.hijos.obtener(c);
      if (!hijo) {
        hijo = crearNodo();
        nodo.hijos.establecer(c, hijo);
      }
      nodo = hijo;
    }
    if (nodo.valores.length === 0) this.#palabras += 1;
    if (!nodo.valores.includes(valor)) nodo.valores.push(valor);
    return this;
  }

  #nodoDe(prefijo) {
    let nodo = this.#raiz;
    for (const c of prefijo) {
      nodo = nodo.hijos.obtener(c);
      if (!nodo) return null;
    }
    return nodo;
  }

  /** Indica si la palabra exacta fue insertada. */
  contiene(palabra) {
    return (this.#nodoDe(palabra)?.valores.length ?? 0) > 0;
  }

  /**
   * Devuelve, sin repetir, los valores de todas las palabras que empiezan por el prefijo.
   * @param {string} prefijo
   * @param {number} [limite] máximo de valores a devolver
   * @returns {V[]}
   */
  buscarPorPrefijo(prefijo, limite = Infinity) {
    const inicio = this.#nodoDe(prefijo);
    if (!inicio) return [];
    const resultado = new Set();
    const pendientes = [inicio];
    while (pendientes.length > 0 && resultado.size < limite) {
      const nodo = pendientes.pop();
      for (const v of nodo.valores) {
        if (resultado.size >= limite) break;
        resultado.add(v);
      }
      pendientes.push(...nodo.hijos.valores());
    }
    return [...resultado];
  }

  /** Cantidad de palabras distintas insertadas. */
  get tamano() {
    return this.#palabras;
  }
}
