import { BBOX_SAN_CRISTOBAL } from '@tachira/shared';
import { describe, expect, it } from 'vitest';
import {
  consultaOverpass,
  direccionDesdeEtiquetas,
  normalizarElemento,
  normalizarRespuesta,
  serviciosDesdeEtiquetas,
  telefonosDesdeEtiquetas,
  tipoDesdeEtiquetas,
} from '../src/osm/normalizar.js';

describe('consultaOverpass', () => {
  it('incluye las etiquetas requeridas y el área', () => {
    const q = consultaOverpass();
    expect(q).toContain('pharmacy|hospital|clinic|doctors|fire_station');
    expect(q).toContain('nwr["healthcare"]');
    expect(q).toContain('"emergency"="ambulance_station"');
    expect(q).toContain(BBOX_SAN_CRISTOBAL.join(','));
    expect(consultaOverpass([1, 2, 3, 4])).toContain('(1,2,3,4)');
  });
});

describe('tipoDesdeEtiquetas', () => {
  it.each([
    [{ amenity: 'pharmacy' }, 'farmacia'],
    [{ healthcare: 'pharmacy' }, 'farmacia'],
    [{ amenity: 'hospital' }, 'hospital'],
    [{ amenity: 'clinic' }, 'clinica'],
    [{ amenity: 'doctors' }, 'clinica'],
    [{ healthcare: 'centre' }, 'clinica'],
    [{ healthcare: 'laboratory' }, 'laboratorio'],
    [{ healthcare: 'blood_bank' }, 'laboratorio'],
    [{ healthcare: 'diagnostic' }, 'centro_diagnostico'],
    [{ amenity: 'clinic', 'healthcare:speciality': 'radiology' }, 'centro_diagnostico'],
    [{ amenity: 'fire_station' }, 'bomberos'],
    [{ emergency: 'ambulance_station' }, 'ambulancia'],
    [{ healthcare: 'dentist' }, null],
    [{ amenity: 'cafe' }, null],
  ])('%j → %s', (tags, tipo) => {
    expect(tipoDesdeEtiquetas(tags)).toBe(tipo);
  });
});

describe('etiquetas auxiliares', () => {
  it('deduce los servicios', () => {
    expect(
      serviciosDesdeEtiquetas(
        { emergency: 'yes', 'healthcare:speciality': 'paediatrics;gynaecology;radiology' },
        'hospital',
      ).sort(),
    ).toEqual(['maternidad', 'pediatria', 'rayos_x', 'urgencias']);
    expect(serviciosDesdeEtiquetas({}, 'laboratorio')).toEqual(['laboratorio']);
    expect(serviciosDesdeEtiquetas({ healthcare: 'blood_bank' }, 'laboratorio')).toEqual([
      'banco_sangre',
    ]);
    expect(serviciosDesdeEtiquetas({}, 'farmacia')).toEqual([]);
  });

  it('limpia y deduplica los teléfonos', () => {
    expect(
      telefonosDesdeEtiquetas({
        phone: '+58 276-555 01 01; 0276 5550102',
        'contact:phone': '+58 276-555 01 01',
        'contact:mobile': '123',
      }),
    ).toEqual(['+582765550101', '02765550102']);
    expect(telefonosDesdeEtiquetas({})).toEqual([]);
  });

  it('arma la dirección', () => {
    expect(direccionDesdeEtiquetas({ 'addr:full': ' Av. Principal ' })).toBe('Av. Principal');
    expect(
      direccionDesdeEtiquetas({
        'addr:street': 'Carrera 5',
        'addr:housenumber': '10-20',
        'addr:suburb': 'Centro',
        'addr:city': 'San Cristóbal',
      }),
    ).toBe('Carrera 5 10-20, Centro, San Cristóbal');
    expect(direccionDesdeEtiquetas({})).toBeNull();
  });
});

describe('normalizarElemento', () => {
  const nodo = {
    type: 'node',
    id: 42,
    lat: 7.77,
    lon: -72.22,
    timestamp: '2026-03-01T10:00:00Z',
    tags: { amenity: 'pharmacy', name: ' Farmacia Central ', opening_hours: 'Mo-Fr 08:00-18:00' },
  };

  it('normaliza un nodo completo', () => {
    const est = normalizarElemento(nodo);
    expect(est).toMatchObject({
      osmId: 'node/42',
      nombre: 'Farmacia Central',
      tipo: 'farmacia',
      lat: 7.77,
      lng: -72.22,
      es24h: false,
      direccion: null,
    });
    expect(est.horario.lun).toEqual([{ abre: '08:00', cierra: '18:00' }]);
    expect(est.fechaVerificacion.toISOString()).toBe('2026-03-01T10:00:00.000Z');
  });

  it('usa el centro en vías y relaciones', () => {
    const est = normalizarElemento({
      type: 'way',
      id: 7,
      center: { lat: 7.7, lon: -72.2 },
      tags: { amenity: 'hospital', name: 'Hospital', opening_hours: '24/7' },
    });
    expect(est).toMatchObject({ osmId: 'way/7', lat: 7.7, lng: -72.2, es24h: true, horario: null });
    expect(est.fechaVerificacion).toBeNull();
  });

  it('da un nombre genérico a bomberos y ambulancias', () => {
    expect(normalizarElemento({ ...nodo, tags: { amenity: 'fire_station' } }).nombre).toBe(
      'Estación de bomberos',
    );
    expect(normalizarElemento({ ...nodo, tags: { emergency: 'ambulance_station' } }).nombre).toBe(
      'Base de ambulancias',
    );
  });

  it('descarta lo que no se puede usar', () => {
    expect(normalizarElemento(null)).toBeNull();
    expect(normalizarElemento({ type: 'way', id: 1, tags: nodo.tags })).toBeNull();
    expect(normalizarElemento({ ...nodo, tags: { amenity: 'pharmacy' } })).toBeNull();
    expect(normalizarElemento({ ...nodo, tags: { healthcare: 'dentist', name: 'X' } })).toBeNull();
  });

  it('ignora una fecha inválida', () => {
    expect(normalizarElemento({ ...nodo, timestamp: 'ayer' }).fechaVerificacion).toBeNull();
  });
});

describe('normalizarRespuesta', () => {
  it('filtra y no repite osm_id', () => {
    const el = {
      type: 'node',
      id: 1,
      lat: 7.7,
      lon: -72.2,
      tags: { amenity: 'clinic', name: 'A' },
    };
    const r = normalizarRespuesta({
      elements: [el, { ...el, tags: { ...el.tags, name: 'B' } }, { type: 'node', id: 2 }],
    });
    expect(r).toHaveLength(1);
    expect(r[0].nombre).toBe('B');
    expect(normalizarRespuesta(undefined)).toEqual([]);
  });
});
