import { describe, expect, it } from 'vitest';
import { Cola, ColaPrioridad, ListaEnlazada, Pila, TablaHash, Trie, nMenores } from './index.js';

describe('Cola', () => {
  it('entrega los elementos en orden de llegada', () => {
    const cola = new Cola();
    cola.encolar('a').encolar('b').encolar('c');
    expect(cola.tamano).toBe(3);
    expect(cola.frente()).toBe('a');
    expect(cola.desencolar()).toBe('a');
    expect(cola.desencolar()).toBe('b');
    expect(cola.aArreglo()).toEqual(['c']);
  });

  it('devuelve undefined cuando está vacía y se puede reutilizar', () => {
    const cola = new Cola([1]);
    expect(cola.desencolar()).toBe(1);
    expect(cola.desencolar()).toBeUndefined();
    expect(cola.frente()).toBeUndefined();
    expect(cola.estaVacia()).toBe(true);
    cola.encolar(2);
    expect(cola.aArreglo()).toEqual([2]);
  });
});

describe('Pila', () => {
  it('entrega primero el último elemento apilado', () => {
    const pila = new Pila();
    pila.apilar(1).apilar(2).apilar(3);
    expect(pila.cima()).toBe(3);
    expect(pila.desapilar()).toBe(3);
    expect(pila.aArreglo()).toEqual([2, 1]);
    expect(pila.tamano).toBe(2);
  });

  it('descarta el elemento más antiguo al superar la capacidad', () => {
    const pila = new Pila(2);
    pila.apilar(1).apilar(2).apilar(3);
    expect(pila.aArreglo()).toEqual([3, 2]);
  });

  it('maneja la pila vacía', () => {
    const pila = new Pila();
    expect(pila.desapilar()).toBeUndefined();
    expect(pila.cima()).toBeUndefined();
    pila.apilar(1);
    pila.vaciar();
    expect(pila.estaVacia()).toBe(true);
    expect(() => new Pila(0)).toThrow(RangeError);
  });
});

describe('ListaEnlazada', () => {
  it('inserta al inicio y al final', () => {
    const lista = new ListaEnlazada([2, 3]);
    lista.agregarAlInicio(1).agregarAlFinal(4);
    expect(lista.aArreglo()).toEqual([1, 2, 3, 4]);
    expect(lista.primero()).toBe(1);
    expect(lista.ultimo()).toBe(4);
    expect(lista.tamano).toBe(4);
  });

  it('inserta al inicio en una lista vacía', () => {
    const lista = new ListaEnlazada();
    lista.agregarAlInicio('x');
    expect(lista.ultimo()).toBe('x');
  });

  it('busca y quita elementos', () => {
    const lista = new ListaEnlazada([1, 2, 3]);
    expect(lista.buscar((v) => v > 1)).toBe(2);
    expect(lista.buscar((v) => v > 5)).toBeUndefined();
    expect(lista.quitar((v) => v === 3)).toBe(3);
    expect(lista.ultimo()).toBe(2);
    expect(lista.quitar((v) => v === 1)).toBe(1);
    expect(lista.quitar((v) => v === 9)).toBeUndefined();
    expect(lista.aArreglo()).toEqual([2]);
    expect(lista.quitarPrimero()).toBe(2);
    expect(lista.quitarPrimero()).toBeUndefined();
    expect(lista.estaVacia()).toBe(true);
    expect(lista.ultimo()).toBeUndefined();
  });
});

describe('TablaHash', () => {
  it('guarda, reemplaza, consulta y elimina', () => {
    const tabla = new TablaHash();
    tabla.establecer('a', 1).establecer('b', 2).establecer('a', 3);
    expect(tabla.tamano).toBe(2);
    expect(tabla.obtener('a')).toBe(3);
    expect(tabla.tiene('b')).toBe(true);
    expect(tabla.obtener('z')).toBeUndefined();
    expect(tabla.eliminar('a')).toBe(true);
    expect(tabla.eliminar('a')).toBe(false);
    expect(tabla.tiene('a')).toBe(false);
  });

  it('trata las claves numéricas y de texto como la misma', () => {
    const tabla = new TablaHash();
    tabla.establecer(7, 'siete');
    expect(tabla.obtener('7')).toBe('siete');
  });

  it('se redimensiona sin perder datos, incluso con colisiones', () => {
    const tabla = new TablaHash(2);
    for (let i = 0; i < 200; i += 1) tabla.establecer(`clave-${i}`, i);
    expect(tabla.tamano).toBe(200);
    expect(tabla.capacidad).toBeGreaterThan(200);
    for (let i = 0; i < 200; i += 1) expect(tabla.obtener(`clave-${i}`)).toBe(i);
    expect(tabla.claves()).toHaveLength(200);
    expect(tabla.valores().reduce((a, b) => a + b, 0)).toBe(19900);
    tabla.vaciar();
    expect(tabla.tamano).toBe(0);
  });
});

describe('Trie', () => {
  const trie = new Trie();
  trie.insertar('farmacia', 1).insertar('farmatodo', 2).insertar('hospital', 3);
  trie.insertar('farmacia', 4).insertar('farmacia', 4).insertar('', 9);

  it('encuentra los valores por prefijo, sin repetir', () => {
    expect(trie.buscarPorPrefijo('farma').sort()).toEqual([1, 2, 4]);
    expect(trie.buscarPorPrefijo('h')).toEqual([3]);
    expect(trie.buscarPorPrefijo('x')).toEqual([]);
    expect(trie.buscarPorPrefijo('').sort()).toEqual([1, 2, 3, 4]);
  });

  it('respeta el límite de resultados', () => {
    expect(trie.buscarPorPrefijo('farma', 2)).toHaveLength(2);
  });

  it('distingue palabras completas de prefijos', () => {
    expect(trie.contiene('farmacia')).toBe(true);
    expect(trie.contiene('farma')).toBe(false);
    expect(trie.contiene('zzz')).toBe(false);
    expect(trie.tamano).toBe(3);
  });
});

describe('ColaPrioridad', () => {
  it('extrae siempre el menor elemento', () => {
    const cola = new ColaPrioridad();
    [5, 3, 8, 1, 9, 2, 7].forEach((n) => cola.insertar(n));
    expect(cola.cima()).toBe(1);
    const salida = [];
    while (!cola.estaVacia()) salida.push(cola.extraer());
    expect(salida).toEqual([1, 2, 3, 5, 7, 8, 9]);
    expect(cola.extraer()).toBeUndefined();
  });

  it('acepta un comparador propio', () => {
    const cola = new ColaPrioridad((a, b) => b.p - a.p);
    cola.insertar({ p: 1 }).insertar({ p: 5 }).insertar({ p: 3 });
    expect(cola.extraer().p).toBe(5);
    expect(cola.tamano).toBe(2);
  });

  it('ordena igual que sort con datos aleatorios', () => {
    const datos = Array.from({ length: 500 }, (_, i) => (i * 7919) % 1009);
    const cola = new ColaPrioridad();
    datos.forEach((d) => cola.insertar(d));
    const salida = [];
    while (!cola.estaVacia()) salida.push(cola.extraer());
    expect(salida).toEqual([...datos].sort((a, b) => a - b));
  });
});

describe('nMenores', () => {
  const lugares = [
    { n: 'a', d: 5 },
    { n: 'b', d: 1 },
    { n: 'c', d: 9 },
    { n: 'd', d: 3 },
    { n: 'e', d: NaN },
  ];

  it('devuelve los n más cercanos en orden', () => {
    expect(nMenores(lugares, 2, (l) => l.d).map((l) => l.n)).toEqual(['b', 'd']);
  });

  it('devuelve todos si n supera el total e ignora claves no numéricas', () => {
    expect(nMenores(lugares, 10, (l) => l.d).map((l) => l.n)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('devuelve una lista vacía si n no es positivo', () => {
    expect(nMenores(lugares, 0, (l) => l.d)).toEqual([]);
  });
});
