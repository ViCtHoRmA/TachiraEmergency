import { describe, expect, it } from 'vitest';
import {
  aMinutos,
  formatearHora,
  intervalosDelDia,
  momentoLocal,
  tieneHorario,
  validarHorario,
} from './horario.js';

describe('aMinutos y formatearHora', () => {
  it('convierte entre texto y minutos', () => {
    expect(aMinutos('00:00')).toBe(0);
    expect(aMinutos('08:30')).toBe(510);
    expect(aMinutos('23:59')).toBe(1439);
    expect(formatearHora(510)).toBe('8:30');
    expect(formatearHora(1440)).toBe('0:00');
  });

  it('rechaza formatos no válidos', () => {
    for (const valor of ['24:00', '8:00', '08:60', 'abc', '', null, undefined, 800]) {
      expect(aMinutos(valor)).toBeNull();
    }
  });
});

describe('intervalosDelDia', () => {
  it('ordena los intervalos e ignora los mal formados', () => {
    const horario = {
      lun: [
        { abre: '14:00', cierra: '18:00' },
        { abre: 'x', cierra: '10:00' },
        null,
        { abre: '08:00', cierra: '12:00' },
      ],
    };
    expect(intervalosDelDia(horario, 1)).toEqual([
      { abre: 480, cierra: 720 },
      { abre: 840, cierra: 1080 },
    ]);
    expect(intervalosDelDia(horario, 2)).toEqual([]);
    expect(intervalosDelDia(null, 1)).toEqual([]);
  });
});

describe('tieneHorario', () => {
  it('exige al menos un intervalo válido', () => {
    expect(tieneHorario({ sab: [{ abre: '09:00', cierra: '13:00' }] })).toBe(true);
    expect(tieneHorario({ sab: [] })).toBe(false);
    expect(tieneHorario(null)).toBe(false);
  });
});

describe('validarHorario', () => {
  it('acepta un horario bien formado o nulo', () => {
    expect(validarHorario(null)).toEqual([]);
    expect(validarHorario({ lun: [{ abre: '08:00', cierra: '12:00' }], dom: [] })).toEqual([]);
  });

  it('describe los errores', () => {
    expect(validarHorario('texto')).toHaveLength(1);
    expect(validarHorario([])).toHaveLength(1);
    const errores = validarHorario({
      lunes: [],
      mar: 'todo el día',
      mie: [{ abre: '8', cierra: '12:00' }],
    });
    expect(errores).toHaveLength(3);
    expect(errores[0]).toContain('lunes');
  });
});

describe('momentoLocal', () => {
  it('convierte a la hora de Caracas', () => {
    expect(momentoLocal(new Date('2025-03-10T03:30:00Z'))).toEqual({ dia: 0, minutos: 1410 });
    expect(momentoLocal(new Date('2025-03-10T04:00:00Z'))).toEqual({ dia: 1, minutos: 0 });
  });

  it('acepta otra zona horaria', () => {
    expect(momentoLocal(new Date('2025-03-10T04:00:00Z'), 'UTC')).toEqual({ dia: 1, minutos: 240 });
  });
});
