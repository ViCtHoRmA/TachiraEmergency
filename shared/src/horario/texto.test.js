import { describe, expect, it } from 'vitest';
import { horarioATextos, intervalosATexto, textoAIntervalos, textosAHorario } from './texto.js';

describe('texto de un día', () => {
  it('convierte intervalos en texto y viceversa', () => {
    const intervalos = [
      { abre: '08:00', cierra: '12:00' },
      { abre: '14:00', cierra: '18:00' },
    ];
    expect(intervalosATexto(intervalos)).toBe('08:00-12:00, 14:00-18:00');
    expect(textoAIntervalos('08:00-12:00, 14:00-18:00')).toEqual(intervalos);
    expect(intervalosATexto(undefined)).toBe('');
  });

  it('acepta horas de un dígito y otros separadores', () => {
    expect(textoAIntervalos(' 8:00 a 12:00 y 14:00 – 18:00 ')).toEqual([
      { abre: '08:00', cierra: '12:00' },
      { abre: '14:00', cierra: '18:00' },
    ]);
    expect(textoAIntervalos('22:00-06:00; 12:00-13:00')).toHaveLength(2);
  });

  it('el texto vacío es un día cerrado', () => {
    expect(textoAIntervalos('   ')).toEqual([]);
  });

  it.each(['08:00', '08:00-25:00', 'mañana', '08:00-12:00-14:00', '8-12'])(
    'rechaza «%s»',
    (texto) => {
      expect(textoAIntervalos(texto)).toBeNull();
    },
  );
});

describe('horario completo', () => {
  it('ida y vuelta', () => {
    const horario = {
      lun: [{ abre: '08:00', cierra: '18:00' }],
      sab: [{ abre: '22:00', cierra: '06:00' }],
    };
    const textos = horarioATextos(horario);
    expect(textos).toMatchObject({ lun: '08:00-18:00', sab: '22:00-06:00', dom: '' });
    expect(textosAHorario(textos)).toEqual({ horario, errores: [] });
  });

  it('sin intervalos devuelve null, y un horario nulo da textos vacíos', () => {
    expect(textosAHorario(horarioATextos(null))).toEqual({ horario: null, errores: [] });
    expect(textosAHorario({})).toEqual({ horario: null, errores: [] });
  });

  it('señala los días con texto inválido', () => {
    expect(textosAHorario({ lun: '08:00-12:00', mar: 'x', jue: '9' })).toEqual({
      horario: { lun: [{ abre: '08:00', cierra: '12:00' }] },
      errores: ['mar', 'jue'],
    });
  });
});
