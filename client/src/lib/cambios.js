import {
  DIAS_SEMANA,
  ETIQUETAS_DIA,
  ETIQUETAS_FUENTE,
  ETIQUETAS_SERVICIO,
  ETIQUETAS_TIPO,
  intervalosATexto,
} from '@tachira/shared';

const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0].map((i) => DIAS_SEMANA[i]);

const fechaHora = new Intl.DateTimeFormat('es-VE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Caracas',
});
const fecha = new Intl.DateTimeFormat('es-VE', {
  dateStyle: 'medium',
  timeZone: 'America/Caracas',
});

/** Fecha y hora de Caracas, p. ej. «30 dic 2026, 12:04 p. m.». */
export const formatearFechaHora = (iso) => fechaHora.format(new Date(iso));

export const ETIQUETAS_CAMPO = {
  nombre: 'Nombre',
  tipo: 'Tipo',
  direccion: 'Dirección',
  lat: 'Latitud',
  lng: 'Longitud',
  telefonos: 'Teléfonos',
  servicios: 'Servicios',
  es24h: '24 horas',
  horario: 'Horario',
  fechaVerificacion: 'Fecha de verificación',
  fuente: 'Fuente',
  nivelConfianza: 'Nivel de confianza',
  activo: 'Activo',
};

/** Horario en una línea: «Lunes 08:00-12:00 · Martes 08:00-12:00». */
export function resumirHorario(horario) {
  const dias = ORDEN_DIAS.filter((dia) => horario?.[dia]?.length).map(
    (dia) => `${ETIQUETAS_DIA[dia]} ${intervalosATexto(horario[dia])}`,
  );
  return dias.length ? dias.join(' · ') : 'Sin horario';
}

/**
 * Texto legible del valor de un campo, para el historial y la cola de moderación.
 * @param {string} campo
 * @param {unknown} valor
 */
export function formatearValor(campo, valor) {
  if (valor === null || valor === undefined || valor === '') return 'Sin dato';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  switch (campo) {
    case 'horario':
      return resumirHorario(valor);
    case 'fechaVerificacion':
      return fecha.format(new Date(valor));
    case 'fuente':
      return ETIQUETAS_FUENTE[valor] ?? String(valor);
    case 'tipo':
      return ETIQUETAS_TIPO[valor] ?? String(valor);
    case 'servicios':
      return valor.length ? valor.map((s) => ETIQUETAS_SERVICIO[s] ?? s).join(', ') : 'Ninguno';
    case 'telefonos':
      return valor.length ? valor.join(', ') : 'Ninguno';
    case 'ubicacion':
      return `${valor.lat}, ${valor.lng}`;
    default:
      return String(valor);
  }
}

/**
 * Describe lo que propone un reporte, en una frase.
 * @param {{ tipo: string, datos: Record<string, any> }} reporte
 */
export function describirPropuesta({ tipo, datos }) {
  switch (tipo) {
    case 'cerrado':
      return 'Dar de baja el establecimiento.';
    case 'horario_cambiado':
      return datos.es24h
        ? 'Nuevo horario: 24 horas.'
        : `Nuevo horario: ${resumirHorario(datos.horario)}.`;
    case 'numero_incorrecto':
      return datos.telefonos.length
        ? `Teléfonos correctos: ${datos.telefonos.join(', ')}.`
        : 'Quitar todos los teléfonos.';
    case 'servicio_nuevo':
      return `Añadir el servicio: ${ETIQUETAS_SERVICIO[datos.servicio] ?? datos.servicio}.`;
    case 'servicio_inexistente':
      return `Quitar el servicio: ${ETIQUETAS_SERVICIO[datos.servicio] ?? datos.servicio}.`;
    case 'disponibilidad_medicamento':
      return `${datos.medicamento}: ${datos.disponible ? 'disponible' : 'no disponible'}. No cambia la ficha.`;
    default:
      return '';
  }
}

export const ETIQUETAS_ROL = {
  institucion: 'Institución',
  moderador: 'Moderador',
  admin: 'Administrador',
};
