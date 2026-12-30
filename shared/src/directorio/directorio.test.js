import { describe, expect, it } from 'vitest';
import {
  filtrarDirectorio,
  filtrosAUrl,
  filtrosDesdeUrl,
  filtrosVacios,
  hayFiltros,
  IndiceDirectorio,
  masCercanos,
  ordenarPorDistancia,
  vistaDeEmergencia,
} from './directorio.js';

// Miércoles 15 de julio de 2026, 10:00 en Caracas.
const AHORA = new Date('2026-07-15T14:00:00Z');
const RECIENTE = '2026-07-01T12:00:00Z';
const TODO_EL_DIA = Object.fromEntries(
  ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map((d) => [
    d,
    [{ abre: '08:00', cierra: '18:00' }],
  ]),
);
const CENTRO = { lat: 7.7669, lng: -72.225 };

const est = (id, nombre, tipo, extra = {}) => ({
  id,
  nombre,
  tipo,
  lat: CENTRO.lat + id * 0.001,
  lng: CENTRO.lng,
  servicios: [],
  es24h: false,
  horario: null,
  fechaVerificacion: RECIENTE,
  ...extra,
});

const DATOS = [
  est(1, 'Farmacia San José', 'farmacia', { horario: TODO_EL_DIA }),
  est(2, 'Hospital Central de San Cristóbal', 'hospital', {
    es24h: true,
    servicios: ['urgencias', 'pediatria', 'banco_sangre'],
  }),
  est(3, 'Clínica Táchira', 'clinica', { servicios: ['urgencias'] }),
  est(4, 'Farmacia Ñandú 24 Horas', 'farmacia', {
    es24h: true,
    fechaVerificacion: '2024-01-01T00:00:00Z',
  }),
  est(5, 'Bomberos de San Cristóbal', 'bomberos', { es24h: true }),
  est(6, 'Farmacia Nocturna', 'farmacia', {
    horario: { mie: [{ abre: '20:00', cierra: '23:00' }] },
  }),
];
const indice = new IndiceDirectorio(DATOS);
const ids = (lista) => lista.map((e) => e.id);
const con = (filtros) => ids(filtrarDirectorio(indice, { ...filtrosVacios(), ...filtros }, AHORA));

describe('IndiceDirectorio', () => {
  it('da acceso por id, también si llega como texto', () => {
    expect(indice.tamano).toBe(6);
    expect(indice.obtener(3).nombre).toBe('Clínica Táchira');
    expect(indice.obtener('3').nombre).toBe('Clínica Táchira');
    expect(indice.obtener(99)).toBeUndefined();
    expect(indice.todos()).toBe(DATOS);
    expect(new IndiceDirectorio().tamano).toBe(0);
  });

  it('busca por prefijo sin distinguir tildes, mayúsculas ni eñes', () => {
    expect(ids(indice.buscar('tachira'))).toEqual([3]);
    expect(ids(indice.buscar('TÁCH'))).toEqual([3]);
    expect(ids(indice.buscar('clinica'))).toEqual([3]);
    expect(ids(indice.buscar('nandu'))).toEqual([4]);
    expect(ids(indice.buscar('farm'))).toEqual([1, 4, 6]);
  });

  it('exige todos los términos, en cualquier orden', () => {
    expect(ids(indice.buscar('san cristobal'))).toEqual([2, 5]);
    expect(ids(indice.buscar('cristóbal bomb'))).toEqual([5]);
    expect(ids(indice.buscar('farmacia hospital'))).toEqual([]);
    expect(ids(indice.buscar('zzz san'))).toEqual([]);
  });

  it('una consulta vacía no filtra', () => {
    expect(indice.buscarIds('  ')).toBeNull();
    expect(indice.buscar('')).toHaveLength(6);
    expect(indice.buscar(' ¿? ')).toHaveLength(6);
  });
});

describe('filtrarDirectorio', () => {
  it('sin filtros devuelve todo con el estado calculado', () => {
    const todos = filtrarDirectorio(indice, filtrosVacios(), AHORA);
    expect(todos.map((e) => e.estado.codigo)).toEqual([
      'abierto',
      '24_horas',
      'sin_datos',
      'verificar_horario',
      '24_horas',
      'cerrado',
    ]);
    expect(DATOS[0]).not.toHaveProperty('estado');
  });

  it('filtra por tipo (cualquiera) y por servicio (todos)', () => {
    expect(con({ tipos: ['hospital', 'clinica'] })).toEqual([2, 3]);
    expect(con({ servicios: ['urgencias'] })).toEqual([2, 3]);
    expect(con({ servicios: ['urgencias', 'pediatria'] })).toEqual([2]);
    expect(con({ tipos: ['farmacia'], servicios: ['urgencias'] })).toEqual([]);
  });

  it('«abierto ahora» excluye los cerrados, los que no tienen datos y los vencidos', () => {
    expect(con({ abierto: true })).toEqual([1, 2, 5]);
  });

  it('«24 horas» usa el dato declarado; combinado con «abierto» excluye los vencidos', () => {
    expect(con({ es24h: true })).toEqual([2, 4, 5]);
    expect(con({ es24h: true, abierto: true })).toEqual([2, 5]);
  });

  it('combina la búsqueda con los demás filtros', () => {
    expect(con({ q: 'san', tipos: ['farmacia'] })).toEqual([1]);
    expect(con({ q: 'farmacia', abierto: true })).toEqual([1]);
  });

  it('el estado depende del momento de la consulta', () => {
    const noche = new Date('2026-07-16T01:00:00Z'); // miércoles 21:00 en Caracas
    expect(ids(filtrarDirectorio(indice, { ...filtrosVacios(), abierto: true }, noche))).toEqual([
      2, 5, 6,
    ]);
  });
});

describe('distancias', () => {
  it('ordenarPorDistancia añade la distancia y ordena del más cercano al más lejano', () => {
    const origen = { lat: CENTRO.lat + 0.0034, lng: CENTRO.lng };
    const orden = ordenarPorDistancia(DATOS, origen);
    expect(ids(orden)).toEqual([3, 4, 2, 5, 1, 6]);
    expect(orden[0].distancia).toBeCloseTo(44.5, 0);
    expect(DATOS[0]).not.toHaveProperty('distancia');
  });

  it('a igual distancia, ordena por nombre', () => {
    const mismos = [est(1, 'Zeta', 'farmacia'), { ...est(1, 'Ámbar', 'farmacia'), id: 2 }];
    expect(ordenarPorDistancia(mismos, CENTRO).map((e) => e.nombre)).toEqual(['Ámbar', 'Zeta']);
  });

  it('masCercanos devuelve los n más cercanos que cumplen la condición', () => {
    const farmacias = masCercanos(DATOS, CENTRO, {
      n: 2,
      condicion: (e) => e.tipo === 'farmacia',
      ahora: AHORA,
    });
    expect(ids(farmacias)).toEqual([1, 4]);
    expect(farmacias[0].estado.codigo).toBe('abierto');
    expect(farmacias[0].distancia).toBeLessThan(farmacias[1].distancia);
    expect(ids(masCercanos(DATOS, CENTRO))).toEqual([1, 2, 3]);
    expect(masCercanos(DATOS, CENTRO, { n: 0 })).toEqual([]);
    expect(masCercanos([], CENTRO)).toEqual([]);
  });

  it('vistaDeEmergencia agrupa urgencias, bomberos y banco de sangre', () => {
    const grupos = vistaDeEmergencia(DATOS, CENTRO, { n: 1, ahora: AHORA });
    expect(grupos.map((g) => [g.clave, ids(g.establecimientos)])).toEqual([
      ['urgencias', [2]],
      ['bomberos', [5]],
      ['banco_sangre', [2]],
    ]);
    expect(ids(vistaDeEmergencia(DATOS, CENTRO, { ahora: AHORA })[0].establecimientos)).toEqual([
      2, 3,
    ]);
    expect(
      vistaDeEmergencia([{ ...DATOS[0], servicios: undefined }], CENTRO)[0].establecimientos,
    ).toEqual([]);
  });
});

describe('filtros en la URL', () => {
  it('ida y vuelta', () => {
    const filtros = {
      tipos: ['farmacia', 'hospital'],
      servicios: ['urgencias'],
      abierto: true,
      es24h: true,
      q: 'san josé',
    };
    const url = filtrosAUrl(filtros);
    expect(url).toBe('tipo=farmacia%2Chospital&servicio=urgencias&abierto=1&24h=1&q=san+jos%C3%A9');
    expect(filtrosDesdeUrl(url)).toEqual(filtros);
    expect(filtrosDesdeUrl(new URLSearchParams(url))).toEqual(filtros);
  });

  it('sin filtros la URL queda vacía', () => {
    expect(filtrosAUrl(filtrosVacios())).toBe('');
    expect(filtrosAUrl({ ...filtrosVacios(), q: '   ' })).toBe('');
    expect(filtrosDesdeUrl('')).toEqual(filtrosVacios());
  });

  it('ignora valores desconocidos o repetidos', () => {
    expect(
      filtrosDesdeUrl('tipo=farmacia,panaderia,farmacia&servicio=spa&abierto=si&24h=0'),
    ).toEqual({
      ...filtrosVacios(),
      tipos: ['farmacia'],
    });
  });

  it('hayFiltros', () => {
    expect(hayFiltros(filtrosVacios())).toBe(false);
    expect(hayFiltros({ ...filtrosVacios(), q: '  ' })).toBe(false);
    expect(hayFiltros({ ...filtrosVacios(), q: 'a' })).toBe(true);
    expect(hayFiltros({ ...filtrosVacios(), es24h: true })).toBe(true);
    expect(hayFiltros({ ...filtrosVacios(), tipos: ['farmacia'] })).toBe(true);
  });
});
