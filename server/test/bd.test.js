import { calcularEstado, validarHorario } from '@tachira/shared';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cerrarPool, consultar, transaccion } from '../src/db/pool.js';
import { consultarConRespaldo, importarOsm } from '../src/osm/importador.js';
import { insertar, upsertDesdeOsm } from '../src/repositories/establecimientos.js';
import { ESTABLECIMIENTOS_DEMO, USUARIOS_DEMO } from '../src/seed/datosDemo.js';
import { sembrar } from '../src/seed/sembrar.js';

const AHORA = new Date('2026-06-15T15:00:00Z');
const PASSWORD = 'ClaveDePrueba1';

const osm = (extra = {}) => ({
  osmId: 'node/1',
  nombre: 'Farmacia OSM',
  tipo: 'farmacia',
  direccion: null,
  lat: 7.77,
  lng: -72.22,
  telefonos: [],
  servicios: [],
  es24h: false,
  horario: { lun: [{ abre: '08:00', cierra: '18:00' }] },
  fechaVerificacion: new Date('2026-05-01T00:00:00Z'),
  ...extra,
});

beforeEach(async () => {
  await consultar(
    'TRUNCATE establecimientos, usuarios, reportes, historial_cambios RESTART IDENTITY CASCADE',
  );
});

afterAll(cerrarPool);

describe('esquema', () => {
  it('crea las tablas y el índice espacial GiST', async () => {
    const tablas = await consultar(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    expect(tablas.rows.map((f) => f.table_name)).toEqual(
      expect.arrayContaining(['establecimientos', 'usuarios', 'reportes', 'historial_cambios']),
    );
    const indices = await consultar(
      `SELECT indexdef FROM pg_indexes WHERE tablename = 'establecimientos'`,
    );
    expect(indices.rows.some((f) => /USING gist \(ubicacion\)/i.test(f.indexdef))).toBe(true);
  });

  it('rechaza valores fuera de catálogo', async () => {
    await expect(
      insertar({ nombre: 'X', tipo: 'panaderia', lat: 7.7, lng: -72.2 }),
    ).rejects.toThrow();
    await expect(
      insertar({ nombre: 'X', tipo: 'farmacia', lat: 7.7, lng: -72.2, servicios: ['spa'] }),
    ).rejects.toThrow();
  });
});

describe('repositorio de establecimientos', () => {
  it('inserta y devuelve lat/lng desde PostGIS', async () => {
    const est = await insertar({ nombre: 'Clínica', tipo: 'clinica', lat: 7.7701, lng: -72.2301 });
    expect(est).toMatchObject({ nombre: 'Clínica', fuente: 'campo', activo: true, es24h: false });
    expect(est.lat).toBeCloseTo(7.7701, 6);
    expect(est.lng).toBeCloseTo(-72.2301, 6);
  });

  it('upsert por osm_id: inserta, actualiza y no pisa otras fuentes', async () => {
    expect(await upsertDesdeOsm(osm())).toBe('insertado');
    expect(await upsertDesdeOsm(osm({ nombre: 'Farmacia renombrada' }))).toBe('actualizado');
    let { rows } = await consultar('SELECT nombre, fuente FROM establecimientos');
    expect(rows).toEqual([{ nombre: 'Farmacia renombrada', fuente: 'osm' }]);

    const antigua = osm({ nombre: 'Edición antigua', fechaVerificacion: new Date('2026-01-01Z') });
    expect(await upsertDesdeOsm(antigua)).toBe('omitido');
    ({ rows } = await consultar('SELECT nombre, fuente FROM establecimientos'));
    expect(rows).toEqual([{ nombre: 'Farmacia renombrada', fuente: 'osm' }]);

    await consultar(`UPDATE establecimientos SET fuente = 'campo', nombre = 'Verificada'`);
    expect(await upsertDesdeOsm(osm({ nombre: 'Otra vez OSM' }))).toBe('omitido');
    ({ rows } = await consultar('SELECT nombre, fuente FROM establecimientos'));
    expect(rows).toEqual([{ nombre: 'Verificada', fuente: 'campo' }]);
  });
});

describe('transaccion', () => {
  it('revierte si la función lanza', async () => {
    await expect(
      transaccion(async (cliente) => {
        await insertar({ nombre: 'Temporal', tipo: 'clinica', lat: 7.7, lng: -72.2 }, cliente);
        throw new Error('fallo');
      }),
    ).rejects.toThrow('fallo');
    const { rows } = await consultar('SELECT count(*)::int AS n FROM establecimientos');
    expect(rows[0].n).toBe(0);
  });
});

describe('seed', () => {
  it('los datos de demostración son válidos y cubren todos los estados', () => {
    const estados = new Set();
    for (const { verificadoHaceDias, ...demo } of ESTABLECIMIENTOS_DEMO) {
      expect(validarHorario(demo.horario ?? null), demo.nombre).toEqual([]);
      const fechaVerificacion =
        verificadoHaceDias === null ? null : new Date(AHORA.getTime() - verificadoHaceDias * 864e5);
      estados.add(calcularEstado({ ...demo, fechaVerificacion }, AHORA).codigo);
    }
    expect([...estados].sort()).toEqual(
      ['24_horas', 'abierto', 'cerrado', 'sin_datos', 'verificar_horario'].sort(),
    );
  });

  it('carga los datos y es idempotente', async () => {
    const opciones = { password: PASSWORD, ahora: AHORA, rondasHash: 4 };
    const primera = await transaccion((c) => sembrar(c, opciones));
    expect(primera).toEqual({
      establecimientos: ESTABLECIMIENTOS_DEMO.length,
      usuarios: USUARIOS_DEMO.length,
    });
    const segunda = await transaccion((c) => sembrar(c, opciones));
    expect(segunda.establecimientos).toBe(0);

    const { rows } = await consultar(
      `SELECT u.rol, u.password_hash, e.nombre AS establecimiento
       FROM usuarios u LEFT JOIN establecimientos e ON e.id = u.establecimiento_id ORDER BY u.rol`,
    );
    expect(rows.map((f) => f.rol)).toEqual(['admin', 'institucion', 'moderador']);
    expect(rows[1].establecimiento).toBe('Policlínica Demo Los Andes');
    expect(rows.every((f) => f.password_hash !== PASSWORD)).toBe(true);
  });
});

describe('importador OSM', () => {
  const respuesta = {
    elements: [
      {
        type: 'node',
        id: 1,
        lat: 7.77,
        lon: -72.22,
        tags: { amenity: 'pharmacy', name: 'Farmacia' },
      },
      {
        type: 'way',
        id: 2,
        center: { lat: 7.76, lon: -72.23 },
        tags: { amenity: 'hospital', name: 'Hospital' },
      },
      {
        type: 'node',
        id: 3,
        lat: 7.75,
        lon: -72.21,
        tags: { healthcare: 'dentist', name: 'Dental' },
      },
    ],
  };
  const ok = () => ({ ok: true, status: 200, json: async () => respuesta });

  it('importa, y al repetir actualiza sin duplicar', async () => {
    const buscar = vi.fn(async () => ok());
    const r1 = await importarOsm({ url: 'https://a.test/api', buscar });
    expect(r1).toEqual({ recibidos: 3, validos: 2, insertados: 2, actualizados: 0, omitidos: 0 });
    const [url, opciones] = buscar.mock.calls[0];
    expect(url).toBe('https://a.test/api');
    expect(opciones.method).toBe('POST');
    expect(opciones.body.get('data')).toContain('ambulance_station');

    await consultar(`UPDATE establecimientos SET fuente = 'institucion' WHERE osm_id = 'way/2'`);
    const r2 = await importarOsm({ url: 'https://a.test/api', buscar });
    expect(r2).toMatchObject({ insertados: 0, actualizados: 1, omitidos: 1 });
  });

  it('pasa al siguiente servidor cuando uno falla', async () => {
    const buscar = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }),
      )
      .mockResolvedValueOnce({ ok: false, status: 504 })
      .mockResolvedValueOnce(ok());
    const r = await consultarConRespaldo(
      'https://a.test/x, https://b.test/x,https://c.test/x',
      'q',
      buscar,
    );
    expect(r).toBe(respuesta);
    expect(buscar.mock.calls.map((c) => c[0])).toEqual([
      'https://a.test/x',
      'https://b.test/x',
      'https://c.test/x',
    ]);
  });

  it('trata como fallo un error de ejecución con HTTP 200', async () => {
    const parcial = { elements: [], remark: 'runtime error: Query timed out in "query" at line 3' };
    const buscar = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => parcial })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({}) })
      .mockResolvedValueOnce(ok());
    const urls = ['https://a.test/x', 'https://b.test/x', 'https://c.test/x'];
    expect(await consultarConRespaldo(urls, 'q', buscar)).toBe(respuesta);
    expect(buscar).toHaveBeenCalledTimes(3);
  });

  it('informa todos los fallos si ningún servidor responde', async () => {
    const buscar = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }),
      )
      .mockResolvedValueOnce({ ok: false, status: 429 });
    await expect(
      consultarConRespaldo(['https://a.test/x', 'https://b.test/x'], 'q', buscar),
    ).rejects.toThrow(/a\.test: fetch failed \(ECONNREFUSED\); b\.test: Overpass respondió 429/);
    await expect(consultarConRespaldo(' , ', 'q', buscar)).rejects.toThrow(/ningún servidor/);
  });
});
