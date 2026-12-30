import { describe, expect, it } from 'vitest';
import { ESTADOS, antiguedadVerificacion, calcularEstado } from './calcularEstado.js';

/** Crea un instante a partir de una fecha y hora locales de Caracas (UTC−4). */
const caracas = (fechaHora) => new Date(`${fechaHora}:00-04:00`);
const MS_DIA = 86400000;

// El 10 de marzo de 2025 fue lunes.
const LUNES_10H = caracas('2025-03-10T10:00');
const VERIFICADO_HACE_POCO = caracas('2025-03-01T09:00');

const HORARIO_OFICINA = {
  lun: [
    { abre: '08:00', cierra: '12:00' },
    { abre: '14:00', cierra: '18:00' },
  ],
  mar: [{ abre: '08:00', cierra: '18:00' }],
  mie: [{ abre: '08:00', cierra: '18:00' }],
  jue: [{ abre: '08:00', cierra: '18:00' }],
  vie: [{ abre: '08:00', cierra: '18:00' }],
  sab: [{ abre: '09:00', cierra: '13:00' }],
};

const HORARIO_NOCTURNO = {
  vie: [{ abre: '20:00', cierra: '02:00' }],
  sab: [{ abre: '20:00', cierra: '02:00' }],
};

const est = (extra = {}) => ({
  nombre: 'Farmacia de prueba',
  es24h: false,
  horario: HORARIO_OFICINA,
  fechaVerificacion: VERIFICADO_HACE_POCO,
  ...extra,
});

describe('calcularEstado: verificación', () => {
  it('pide verificar cuando nunca se verificó', () => {
    const estado = calcularEstado(est({ fechaVerificacion: null }), LUNES_10H);
    expect(estado.codigo).toBe(ESTADOS.VERIFICAR);
    expect(estado.etiqueta).toBe('Verificar horario');
    expect(estado.abierto).toBeNull();
    expect(estado.verificacion.dias).toBeNull();
    expect(estado.detalle).toMatch(/nunca/);
  });

  it('pide verificar cuando la fecha no es válida', () => {
    expect(calcularEstado(est({ fechaVerificacion: 'no-es-fecha' }), LUNES_10H).codigo).toBe(
      ESTADOS.VERIFICAR,
    );
  });

  it('a los 180 días exactos la verificación sigue vigente', () => {
    const fechaVerificacion = new Date(LUNES_10H.getTime() - 180 * MS_DIA);
    const estado = calcularEstado(est({ fechaVerificacion }), LUNES_10H);
    expect(estado.codigo).toBe(ESTADOS.ABIERTO);
    expect(estado.verificacion).toMatchObject({ dias: 180, vencida: false });
  });

  it('un milisegundo después de los 180 días ya está vencida', () => {
    const fechaVerificacion = new Date(LUNES_10H.getTime() - 180 * MS_DIA - 1);
    const estado = calcularEstado(est({ fechaVerificacion }), LUNES_10H);
    expect(estado.codigo).toBe(ESTADOS.VERIFICAR);
    expect(estado.verificacion).toMatchObject({ dias: 180, vencida: true });
  });

  it('con 181 días está vencida aunque el horario diga que está abierto', () => {
    const fechaVerificacion = new Date(LUNES_10H.getTime() - 181 * MS_DIA);
    const estado = calcularEstado(est({ fechaVerificacion }), LUNES_10H);
    expect(estado.codigo).toBe(ESTADOS.VERIFICAR);
    expect(estado.abierto).toBeNull();
    expect(estado.detalle).toContain('181 días');
  });

  it('un establecimiento de 24 horas con la verificación vencida pide verificar', () => {
    const fechaVerificacion = new Date(LUNES_10H.getTime() - 200 * MS_DIA);
    const estado = calcularEstado(est({ es24h: true, fechaVerificacion }), LUNES_10H);
    expect(estado.codigo).toBe(ESTADOS.VERIFICAR);
  });

  it('acepta la fecha como texto ISO y los nombres de columna de la base de datos', () => {
    const estado = calcularEstado(
      { es_24h: true, fecha_verificacion: '2025-03-01T13:00:00Z', horario: null },
      LUNES_10H,
    );
    expect(estado.codigo).toBe(ESTADOS.SIEMPRE_ABIERTO);
  });
});

describe('calcularEstado: 24 horas y sin datos', () => {
  it('devuelve 24 horas aunque no tenga horario', () => {
    const estado = calcularEstado(est({ es24h: true, horario: null }), LUNES_10H);
    expect(estado).toMatchObject({
      codigo: ESTADOS.SIEMPRE_ABIERTO,
      etiqueta: '24 horas',
      abierto: true,
    });
  });

  it.each([
    ['nulo', null],
    ['indefinido', undefined],
    ['vacío', {}],
    ['con todos los días vacíos', { lun: [], mar: [] }],
    ['con intervalos mal formados', { lun: [{ abre: '25:00', cierra: 'x' }], mar: 'siempre' }],
    ['que no es un objeto', 'lunes a viernes'],
  ])('devuelve sin datos con un horario %s', (_nombre, horario) => {
    const estado = calcularEstado(est({ horario }), LUNES_10H);
    expect(estado).toMatchObject({ codigo: ESTADOS.SIN_DATOS, abierto: null });
    expect(estado.etiqueta).toBe('Sin datos de horario');
  });

  it('no falla si el establecimiento es nulo', () => {
    expect(calcularEstado(null, LUNES_10H).codigo).toBe(ESTADOS.VERIFICAR);
  });
});

describe('calcularEstado: abierto y cerrado', () => {
  it('está abierto dentro del primer intervalo del día', () => {
    const estado = calcularEstado(est(), LUNES_10H);
    expect(estado).toMatchObject({
      codigo: ESTADOS.ABIERTO,
      etiqueta: 'Abierto ahora',
      abierto: true,
    });
    expect(estado.detalle).toBe('Cierra a las 12:00');
  });

  it('está cerrado entre dos intervalos del mismo día y abre más tarde hoy', () => {
    const estado = calcularEstado(est(), caracas('2025-03-10T13:00'));
    expect(estado.codigo).toBe(ESTADOS.CERRADO);
    expect(estado.proximaApertura).toEqual({ dia: 'lun', hora: '14:00', enDias: 0 });
    expect(estado.detalle).toBe('Abre hoy a las 14:00');
  });

  it('está abierto en el segundo intervalo del día', () => {
    const estado = calcularEstado(est(), caracas('2025-03-10T17:59'));
    expect(estado.codigo).toBe(ESTADOS.ABIERTO);
    expect(estado.detalle).toBe('Cierra a las 18:00');
  });

  it('la hora de apertura es inclusiva y la de cierre es exclusiva', () => {
    expect(calcularEstado(est(), caracas('2025-03-10T08:00')).codigo).toBe(ESTADOS.ABIERTO);
    expect(calcularEstado(est(), caracas('2025-03-10T07:59')).codigo).toBe(ESTADOS.CERRADO);
    expect(calcularEstado(est(), caracas('2025-03-10T12:00')).codigo).toBe(ESTADOS.CERRADO);
    expect(calcularEstado(est(), caracas('2025-03-10T18:00')).codigo).toBe(ESTADOS.CERRADO);
  });

  it('después del cierre indica que abre mañana', () => {
    const estado = calcularEstado(est(), caracas('2025-03-10T19:00'));
    expect(estado.proximaApertura).toEqual({ dia: 'mar', hora: '8:00', enDias: 1 });
    expect(estado.detalle).toBe('Abre mañana a las 8:00');
  });

  it('en un día sin horario salta al siguiente día con horario', () => {
    // Domingo: no hay horario; el siguiente día con horario es el lunes.
    const domingo = calcularEstado(est(), caracas('2025-03-09T10:00'));
    expect(domingo.codigo).toBe(ESTADOS.CERRADO);
    expect(domingo.detalle).toBe('Abre mañana a las 8:00');
    // Sábado por la tarde: el domingo está cerrado, abre el lunes.
    const sabado = calcularEstado(est(), caracas('2025-03-08T15:00'));
    expect(sabado.proximaApertura).toEqual({ dia: 'lun', hora: '8:00', enDias: 2 });
    expect(sabado.detalle).toBe('Abre el lunes a las 8:00');
  });

  it('si solo abre un día a la semana, la próxima apertura puede ser en siete días', () => {
    const horario = { lun: [{ abre: '08:00', cierra: '09:00' }] };
    const estado = calcularEstado(est({ horario }), LUNES_10H);
    expect(estado.proximaApertura).toEqual({ dia: 'lun', hora: '8:00', enDias: 7 });
    expect(estado.detalle).toBe('Abre el lunes a las 8:00');
  });

  it('usa «a la» para la una', () => {
    const horario = {
      lun: [{ abre: '13:00', cierra: '01:00' }],
      mar: [{ abre: '01:00', cierra: '02:00' }],
    };
    expect(calcularEstado(est({ horario }), LUNES_10H).detalle).toBe('Abre hoy a las 13:00');
    expect(calcularEstado(est({ horario }), caracas('2025-03-10T14:00')).detalle).toBe(
      'Cierra a la 1:00',
    );
    const soloMartes = { mar: [{ abre: '01:00', cierra: '02:00' }] };
    expect(calcularEstado(est({ horario: soloMartes }), LUNES_10H).detalle).toBe(
      'Abre mañana a la 1:00',
    );
  });
});

describe('calcularEstado: intervalos que cruzan la medianoche', () => {
  const nocturno = (fechaHora) =>
    calcularEstado(est({ horario: HORARIO_NOCTURNO }), caracas(fechaHora));

  it('está abierto antes de la medianoche', () => {
    const estado = nocturno('2025-03-14T23:30'); // viernes
    expect(estado.codigo).toBe(ESTADOS.ABIERTO);
    expect(estado.detalle).toBe('Cierra a las 2:00');
  });

  it('sigue abierto después de la medianoche por el intervalo del día anterior', () => {
    expect(nocturno('2025-03-15T01:59').codigo).toBe(ESTADOS.ABIERTO); // sábado de madrugada
    expect(nocturno('2025-03-16T00:00').codigo).toBe(ESTADOS.ABIERTO); // domingo de madrugada
  });

  it('cierra a la hora indicada del día siguiente', () => {
    const estado = nocturno('2025-03-15T02:00');
    expect(estado.codigo).toBe(ESTADOS.CERRADO);
    expect(estado.detalle).toBe('Abre hoy a las 20:00');
  });

  it('no arrastra el intervalo a un día cuyo anterior no abre', () => {
    // Viernes de madrugada: el jueves no tiene horario.
    const estado = nocturno('2025-03-14T01:00');
    expect(estado.codigo).toBe(ESTADOS.CERRADO);
    expect(estado.detalle).toBe('Abre hoy a las 20:00');
  });

  it('tras el último cierre de la semana apunta a la semana siguiente', () => {
    const estado = nocturno('2025-03-16T03:00'); // domingo
    expect(estado.proximaApertura).toEqual({ dia: 'vie', hora: '20:00', enDias: 5 });
  });

  it('trata abre = cierra como abierto todo el día', () => {
    const horario = { lun: [{ abre: '00:00', cierra: '00:00' }] };
    const estado = calcularEstado(est({ horario }), LUNES_10H);
    expect(estado.codigo).toBe(ESTADOS.ABIERTO);
    expect(estado.detalle).toBe('Abierto todo el día');
    expect(calcularEstado(est({ horario }), caracas('2025-03-11T00:00')).codigo).toBe(
      ESTADOS.CERRADO,
    );
  });
});

describe('calcularEstado: zona horaria', () => {
  it('usa la hora de Caracas sin importar cómo se exprese el instante', () => {
    // 12:30 UTC del lunes son las 8:30 en Caracas.
    expect(calcularEstado(est(), new Date('2025-03-10T12:30:00Z')).codigo).toBe(ESTADOS.ABIERTO);
    // 02:00 UTC del martes son las 22:00 del lunes en Caracas.
    const estado = calcularEstado(est(), new Date('2025-03-11T02:00:00Z'));
    expect(estado.codigo).toBe(ESTADOS.CERRADO);
    expect(estado.detalle).toBe('Abre mañana a las 8:00');
  });

  it('usa el instante actual si no se indica', () => {
    expect(calcularEstado(est({ es24h: true, fechaVerificacion: new Date() })).codigo).toBe(
      ESTADOS.SIEMPRE_ABIERTO,
    );
  });
});

describe('antiguedadVerificacion', () => {
  it('describe la antigüedad en días', () => {
    const hoy = caracas('2025-03-10T10:00');
    expect(antiguedadVerificacion(caracas('2025-03-10T08:00'), hoy).texto).toBe('Verificado hoy');
    expect(antiguedadVerificacion(caracas('2025-03-09T08:00'), hoy).texto).toBe('Verificado ayer');
    expect(antiguedadVerificacion(caracas('2025-01-24T10:00'), hoy)).toEqual({
      dias: 45,
      vencida: false,
      texto: 'Verificado hace 45 días',
    });
    expect(antiguedadVerificacion(null, hoy)).toEqual({
      dias: null,
      vencida: true,
      texto: 'Nunca verificado',
    });
  });

  it('no devuelve días negativos si la fecha está en el futuro', () => {
    const hoy = caracas('2025-03-10T10:00');
    expect(antiguedadVerificacion(caracas('2025-03-12T10:00'), hoy)).toMatchObject({
      dias: 0,
      vencida: false,
    });
  });
});
