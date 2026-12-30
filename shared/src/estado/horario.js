import { DIAS_SEMANA, ZONA_HORARIA } from '../constantes.js';

/**
 * Horario estructurado de un establecimiento.
 *
 * Es un objeto con una clave por día (`dom`, `lun`, `mar`, `mie`, `jue`, `vie`, `sab`) cuyo
 * valor es una lista de intervalos `{ abre: 'HH:MM', cierra: 'HH:MM' }`:
 * - Un día puede tener varios intervalos (por ejemplo, mañana y tarde).
 * - Si `cierra` es menor o igual que `abre`, el intervalo cruza la medianoche y termina
 *   al día siguiente (`{ abre: '20:00', cierra: '02:00' }`).
 * - Si `abre` y `cierra` son iguales, el establecimiento abre las 24 horas de ese día.
 * - Un día ausente o con la lista vacía significa que ese día está cerrado.
 *
 * @typedef {{ abre: string, cierra: string }} Intervalo
 * @typedef {Partial<Record<'dom'|'lun'|'mar'|'mie'|'jue'|'vie'|'sab', Intervalo[]>>} Horario
 */

const PATRON_HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTOS_DIA = 24 * 60;

/**
 * Convierte 'HH:MM' en minutos desde la medianoche; devuelve `null` si el formato no es válido.
 * @param {unknown} hora
 * @returns {number | null}
 */
export function aMinutos(hora) {
  const m = PATRON_HORA.exec(String(hora ?? ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Formatea minutos desde la medianoche como «8:00» o «14:30». */
export function formatearHora(minutos) {
  const m = ((minutos % MINUTOS_DIA) + MINUTOS_DIA) % MINUTOS_DIA;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * Devuelve los intervalos válidos de un día, en minutos y ordenados por hora de apertura.
 * Los intervalos mal formados se ignoran.
 * @param {Horario | null | undefined} horario
 * @param {number} indiceDia 0 = domingo
 * @returns {{ abre: number, cierra: number }[]}
 */
export function intervalosDelDia(horario, indiceDia) {
  const lista = horario?.[DIAS_SEMANA[indiceDia]];
  if (!Array.isArray(lista)) return [];
  return lista
    .map((i) => ({ abre: aMinutos(i?.abre), cierra: aMinutos(i?.cierra) }))
    .filter((i) => i.abre !== null && i.cierra !== null)
    .sort((a, b) => a.abre - b.abre);
}

/** Indica si el horario tiene al menos un intervalo válido en algún día. */
export function tieneHorario(horario) {
  if (!horario || typeof horario !== 'object') return false;
  return DIAS_SEMANA.some((_, i) => intervalosDelDia(horario, i).length > 0);
}

/**
 * Valida la forma de un horario estructurado.
 * @param {unknown} horario
 * @returns {string[]} lista de errores; vacía si el horario es válido
 */
export function validarHorario(horario) {
  if (horario === null) return [];
  if (typeof horario !== 'object' || Array.isArray(horario))
    return ['El horario debe ser un objeto'];
  const errores = [];
  for (const [dia, lista] of Object.entries(horario)) {
    if (!DIAS_SEMANA.includes(dia)) {
      errores.push(`Día desconocido: ${dia}`);
      continue;
    }
    if (!Array.isArray(lista)) {
      errores.push(`El día ${dia} debe ser una lista de intervalos`);
      continue;
    }
    lista.forEach((intervalo, n) => {
      if (aMinutos(intervalo?.abre) === null || aMinutos(intervalo?.cierra) === null) {
        errores.push(`Intervalo ${n + 1} de ${dia}: las horas deben tener el formato HH:MM`);
      }
    });
  }
  return errores;
}

const formateadores = new Map();

/**
 * Obtiene el día de la semana y los minutos desde la medianoche de un instante,
 * en la zona horaria indicada (por defecto, America/Caracas).
 * @param {Date} fecha
 * @param {string} [zona]
 * @returns {{ dia: number, minutos: number }}
 */
export function momentoLocal(fecha, zona = ZONA_HORARIA) {
  let formateador = formateadores.get(zona);
  if (!formateador) {
    formateador = new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formateadores.set(zona, formateador);
  }
  const partes = Object.fromEntries(formateador.formatToParts(fecha).map((p) => [p.type, p.value]));
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(partes.weekday);
  return { dia, minutos: Number(partes.hour) * 60 + Number(partes.minute) };
}
