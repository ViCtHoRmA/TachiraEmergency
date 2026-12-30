import { validarHorario } from '@tachira/shared';
import { describe, expect, it } from 'vitest';
import { interpretarHorarioOsm } from '../src/osm/horarioOsm.js';

const i = (abre, cierra) => ({ abre, cierra });

describe('interpretarHorarioOsm', () => {
  it('devuelve null si no hay etiqueta', () => {
    expect(interpretarHorarioOsm(undefined)).toBeNull();
    expect(interpretarHorarioOsm('  ')).toBeNull();
  });

  it('reconoce 24/7 y sus equivalentes', () => {
    expect(interpretarHorarioOsm('24/7')).toEqual({ es24h: true, horario: null });
    expect(interpretarHorarioOsm('00:00-24:00')).toEqual({ es24h: true, horario: null });
    expect(interpretarHorarioOsm('Mo-Su 00:00-24:00')).toEqual({ es24h: true, horario: null });
  });

  it('interpreta rangos de días con varias reglas', () => {
    const r = interpretarHorarioOsm('Mo-Fr 08:00-18:00; Sa 08:00-12:00');
    expect(r.es24h).toBe(false);
    expect(Object.keys(r.horario).sort()).toEqual(['jue', 'lun', 'mar', 'mie', 'sab', 'vie']);
    expect(r.horario.lun).toEqual([i('08:00', '18:00')]);
    expect(r.horario.sab).toEqual([i('08:00', '12:00')]);
    expect(validarHorario(r.horario)).toEqual([]);
  });

  it('interpreta listas de días y varios intervalos', () => {
    const r = interpretarHorarioOsm('Mo,We 8:00-12:00,14:00-18:00');
    expect(r.horario).toEqual({
      lun: [i('08:00', '12:00'), i('14:00', '18:00')],
      mie: [i('08:00', '12:00'), i('14:00', '18:00')],
    });
  });

  it('sin días, aplica a toda la semana', () => {
    const r = interpretarHorarioOsm('08:00-20:00');
    expect(Object.keys(r.horario)).toHaveLength(7);
  });

  it('admite rangos que dan la vuelta a la semana y cruces de medianoche', () => {
    const r = interpretarHorarioOsm('Sa-Mo 20:00-02:00');
    expect(r.horario).toEqual({
      dom: [i('20:00', '02:00')],
      lun: [i('20:00', '02:00')],
      sab: [i('20:00', '02:00')],
    });
  });

  it('una regla posterior reemplaza a la anterior; off cierra el día', () => {
    const r = interpretarHorarioOsm('Mo-Su 08:00-20:00; Su off; PH off');
    expect(r.horario.dom).toBeUndefined();
    expect(Object.keys(r.horario)).toHaveLength(6);
  });

  it('acepta una noche que termina en un día fijado por una regla anterior', () => {
    const r = interpretarHorarioOsm('Mo-Fr 08:00-18:00; Su 22:00-03:00; Sa 20:00-24:00');
    expect(r.horario.dom).toEqual([i('22:00', '03:00')]);
    expect(r.horario.sab).toEqual([i('20:00', '00:00')]);
  });

  it('convierte 24:00 en medianoche', () => {
    expect(interpretarHorarioOsm('Mo 18:00-24:00').horario.lun).toEqual([i('18:00', '00:00')]);
  });

  it.each([
    'Mo-Fr 08:00-18:00; PH 09:00-12:00',
    'sunrise-sunset',
    'Mo-Fr 25:00-26:00',
    'Mo-Fr 08:00-18:70',
    'Mo 10:00-24:30',
    'Jan-Mar 08:00-12:00',
    'Mo-Fr 08:00+',
    'Su off',
    'Mo-Su 20:00-02:00; Su off',
    'Fr 22:00-04:00; Sa 10:00-14:00',
    '"con cita previa"',
  ])('devuelve null ante lo que no entiende: %s', (texto) => {
    expect(interpretarHorarioOsm(texto)).toBeNull();
  });
});
