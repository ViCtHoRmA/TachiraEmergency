import { DIAS_SEMANA } from '../constantes.js';
import { aMinutos } from '../estado/horario.js';

/**
 * Convierte los intervalos de un día en texto editable: «08:00-12:00, 14:00-18:00».
 * @param {{ abre: string, cierra: string }[] | undefined} intervalos
 */
export function intervalosATexto(intervalos) {
  return (intervalos ?? []).map((i) => `${i.abre}-${i.cierra}`).join(', ');
}

/**
 * Interpreta el texto de un día. Acepta «8:00-12:00, 14:00-18:00» (también con «a» o «–»).
 * @param {string} texto
 * @returns {{ abre: string, cierra: string }[] | null} `null` si el texto no es válido
 */
export function textoAIntervalos(texto) {
  const partes = texto
    .split(/[,;y]/)
    .map((p) => p.trim())
    .filter(Boolean);
  const intervalos = [];
  for (const parte of partes) {
    const horas = parte.split(/\s*(?:-|–|a)\s*/);
    if (horas.length !== 2) return null;
    const [abre, cierra] = horas.map(normalizarHora);
    if (!abre || !cierra) return null;
    intervalos.push({ abre, cierra });
  }
  return intervalos;
}

/** «8:00» → «08:00»; devuelve `null` si no es una hora válida. */
function normalizarHora(hora) {
  const completa = /^\d:/.test(hora) ? `0${hora}` : hora;
  return aMinutos(completa) === null ? null : completa;
}

/**
 * Convierte un horario estructurado en un texto por día, para un formulario.
 * @param {Record<string, { abre: string, cierra: string }[]> | null | undefined} horario
 * @returns {Record<string, string>}
 */
export function horarioATextos(horario) {
  return Object.fromEntries(DIAS_SEMANA.map((dia) => [dia, intervalosATexto(horario?.[dia])]));
}

/**
 * Convierte los textos de un formulario en un horario estructurado.
 * @param {Record<string, string>} textos
 * @returns {{ horario: Record<string, object[]> | null, errores: string[] }} `horario` es `null`
 *   si ningún día tiene intervalos; `errores` lista los días con texto inválido
 */
export function textosAHorario(textos) {
  const horario = {};
  const errores = [];
  for (const dia of DIAS_SEMANA) {
    const intervalos = textoAIntervalos(textos[dia] ?? '');
    if (intervalos === null) errores.push(dia);
    else if (intervalos.length) horario[dia] = intervalos;
  }
  return { horario: Object.keys(horario).length ? horario : null, errores };
}
