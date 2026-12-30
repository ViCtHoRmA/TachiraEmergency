import { DIAS_SEMANA, DIAS_VIGENCIA_VERIFICACION, ETIQUETAS_DIA } from '../constantes.js';
import { formatearHora, intervalosDelDia, momentoLocal, tieneHorario } from './horario.js';

const MS_DIA = 24 * 60 * 60 * 1000;

/** Códigos de estado posibles de un establecimiento. */
export const ESTADOS = Object.freeze({
  VERIFICAR: 'verificar_horario',
  SIEMPRE_ABIERTO: '24_horas',
  ABIERTO: 'abierto',
  CERRADO: 'cerrado',
  SIN_DATOS: 'sin_datos',
});

/**
 * Antigüedad de la verificación de los datos (F1.11).
 * Se considera vencida cuando tiene **más** de 180 días o cuando nunca se verificó;
 * a los 180 días exactos todavía es vigente.
 * @param {Date | string | null | undefined} fechaVerificacion
 * @param {Date} [ahora]
 * @returns {{ dias: number | null, vencida: boolean, texto: string }}
 */
export function antiguedadVerificacion(fechaVerificacion, ahora = new Date()) {
  const fecha = fechaVerificacion ? new Date(fechaVerificacion) : null;
  if (!fecha || Number.isNaN(fecha.getTime())) {
    return { dias: null, vencida: true, texto: 'Nunca verificado' };
  }
  const transcurrido = ahora.getTime() - fecha.getTime();
  const dias = Math.max(0, Math.floor(transcurrido / MS_DIA));
  const vencida = transcurrido > DIAS_VIGENCIA_VERIFICACION * MS_DIA;
  let texto = `Verificado hace ${dias} días`;
  if (dias === 0) texto = 'Verificado hoy';
  else if (dias === 1) texto = 'Verificado ayer';
  return { dias, vencida, texto };
}

/** Busca el intervalo que contiene el instante actual, incluidos los que vienen del día anterior. */
function intervaloActivo(horario, dia, minutos) {
  for (const i of intervalosDelDia(horario, dia)) {
    if (i.cierra > i.abre ? minutos >= i.abre && minutos < i.cierra : minutos >= i.abre) return i;
  }
  for (const i of intervalosDelDia(horario, (dia + 6) % 7)) {
    if (i.cierra <= i.abre && minutos < i.cierra) return i;
  }
  return null;
}

/** Busca la próxima apertura a partir del instante actual, mirando hasta siete días adelante. */
function proximaApertura(horario, dia, minutos) {
  for (let enDias = 0; enDias <= 7; enDias += 1) {
    const indice = (dia + enDias) % 7;
    const siguiente = intervalosDelDia(horario, indice).find((i) => enDias > 0 || i.abre > minutos);
    if (siguiente) {
      return { dia: DIAS_SEMANA[indice], hora: formatearHora(siguiente.abre), enDias };
    }
  }
  return null;
}

function textoApertura({ dia, hora, enDias }) {
  const articulo = hora.startsWith('1:') ? 'a la' : 'a las';
  if (enDias === 0) return `Abre hoy ${articulo} ${hora}`;
  if (enDias === 1) return `Abre mañana ${articulo} ${hora}`;
  return `Abre el ${ETIQUETAS_DIA[dia].toLowerCase()} ${articulo} ${hora}`;
}

/**
 * Regla central del sistema: calcula el estado de un establecimiento en un instante.
 * Es una función pura, compartida por el cliente y el servidor, y trabaja siempre en la
 * zona horaria America/Caracas, sin importar la del dispositivo.
 *
 * Orden de prioridad:
 * 1. **Verificar horario:** la verificación tiene más de 180 días o nunca se hizo. Tiene
 *    prioridad sobre todo lo demás: un dato viejo nunca se muestra como confiable.
 * 2. **24 horas.**
 * 3. **Sin datos de horario.**
 * 4. **Abierto ahora.**
 * 5. **Cerrado**, con la próxima hora de apertura.
 *
 * Acepta los nombres de campo de la API (`es24h`, `fechaVerificacion`) y los de la base de
 * datos (`es_24h`, `fecha_verificacion`).
 *
 * @param {object} establecimiento
 * @param {Date} [ahora]
 * @returns {{
 *   codigo: 'verificar_horario' | '24_horas' | 'abierto' | 'cerrado' | 'sin_datos',
 *   etiqueta: string,
 *   detalle: string,
 *   abierto: boolean | null,
 *   proximaApertura: { dia: string, hora: string, enDias: number } | null,
 *   verificacion: { dias: number | null, vencida: boolean, texto: string },
 * }}
 */
export function calcularEstado(establecimiento, ahora = new Date()) {
  const est = establecimiento ?? {};
  const verificacion = antiguedadVerificacion(
    est.fechaVerificacion ?? est.fecha_verificacion,
    ahora,
  );
  const base = { abierto: null, proximaApertura: null, verificacion };

  if (verificacion.vencida) {
    return {
      ...base,
      codigo: ESTADOS.VERIFICAR,
      etiqueta: 'Verificar horario',
      detalle:
        verificacion.dias === null
          ? 'El horario nunca se ha verificado. Llama antes de ir.'
          : `El horario se verificó hace ${verificacion.dias} días. Llama antes de ir.`,
    };
  }

  if (est.es24h ?? est.es_24h) {
    return {
      ...base,
      codigo: ESTADOS.SIEMPRE_ABIERTO,
      etiqueta: '24 horas',
      detalle: 'Abierto las 24 horas',
      abierto: true,
    };
  }

  if (!tieneHorario(est.horario)) {
    return {
      ...base,
      codigo: ESTADOS.SIN_DATOS,
      etiqueta: 'Sin datos de horario',
      detalle: 'No hay información del horario',
    };
  }

  const { dia, minutos } = momentoLocal(ahora);
  const activo = intervaloActivo(est.horario, dia, minutos);
  if (activo) {
    const todoElDia = activo.abre === activo.cierra;
    const articulo = formatearHora(activo.cierra).startsWith('1:') ? 'la' : 'las';
    return {
      ...base,
      codigo: ESTADOS.ABIERTO,
      etiqueta: 'Abierto ahora',
      detalle: todoElDia
        ? 'Abierto todo el día'
        : `Cierra a ${articulo} ${formatearHora(activo.cierra)}`,
      abierto: true,
    };
  }

  const apertura = proximaApertura(est.horario, dia, minutos);
  return {
    ...base,
    codigo: ESTADOS.CERRADO,
    etiqueta: 'Cerrado',
    detalle: apertura ? textoApertura(apertura) : 'Cerrado',
    abierto: false,
    proximaApertura: apertura,
  };
}
