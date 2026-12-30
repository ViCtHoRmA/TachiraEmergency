/** Zona horaria con la que se calcula el estado de los establecimientos. */
export const ZONA_HORARIA = 'America/Caracas';

/** Centro de San Cristóbal, usado cuando el usuario no comparte su ubicación. */
export const CENTRO_SAN_CRISTOBAL = Object.freeze({ lat: 7.7669, lng: -72.225 });

/** Área cubierta por el directorio: [sur, oeste, norte, este]. */
export const BBOX_SAN_CRISTOBAL = Object.freeze([7.68, -72.3, 7.86, -72.15]);

/** Número de emergencias nacional. */
export const TELEFONO_EMERGENCIA = '911';

/** Días a partir de los cuales una verificación se considera vencida. */
export const DIAS_VIGENCIA_VERIFICACION = 180;

export const TIPOS_ESTABLECIMIENTO = Object.freeze([
  'farmacia',
  'hospital',
  'clinica',
  'centro_diagnostico',
  'laboratorio',
  'bomberos',
  'ambulancia',
]);

export const SERVICIOS = Object.freeze([
  'urgencias',
  'pediatria',
  'maternidad',
  'laboratorio',
  'rayos_x',
  'banco_sangre',
]);

export const FUENTES = Object.freeze(['osm', 'campo', 'comunidad', 'institucion']);

export const NIVELES_CONFIANZA = Object.freeze(['baja', 'media', 'alta']);

export const ROLES = Object.freeze(['institucion', 'moderador', 'admin']);

export const TIPOS_REPORTE = Object.freeze([
  'cerrado',
  'horario_cambiado',
  'numero_incorrecto',
  'servicio_nuevo',
  'servicio_inexistente',
  'disponibilidad_medicamento',
]);

export const ESTADOS_REPORTE = Object.freeze(['pendiente', 'aprobado', 'rechazado']);

/** Claves de los días en el horario estructurado, empezando por el domingo (como `Date#getDay`). */
export const DIAS_SEMANA = Object.freeze(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab']);

export const ETIQUETAS_TIPO = Object.freeze({
  farmacia: 'Farmacia',
  hospital: 'Hospital',
  clinica: 'Clínica',
  centro_diagnostico: 'Centro de diagnóstico',
  laboratorio: 'Laboratorio',
  bomberos: 'Bomberos',
  ambulancia: 'Ambulancia',
});

export const ETIQUETAS_SERVICIO = Object.freeze({
  urgencias: 'Urgencias',
  pediatria: 'Pediatría',
  maternidad: 'Maternidad',
  laboratorio: 'Laboratorio',
  rayos_x: 'Rayos X',
  banco_sangre: 'Banco de sangre',
});

export const ETIQUETAS_FUENTE = Object.freeze({
  osm: 'OpenStreetMap',
  campo: 'Verificación en campo',
  comunidad: 'Reporte de la comunidad',
  institucion: 'La propia institución',
});

export const ETIQUETAS_DIA = Object.freeze({
  dom: 'Domingo',
  lun: 'Lunes',
  mar: 'Martes',
  mie: 'Miércoles',
  jue: 'Jueves',
  vie: 'Viernes',
  sab: 'Sábado',
});

export const ETIQUETAS_TIPO_REPORTE = Object.freeze({
  cerrado: 'El establecimiento cerró',
  horario_cambiado: 'El horario cambió',
  numero_incorrecto: 'El teléfono es incorrecto',
  servicio_nuevo: 'Ofrece un servicio que no aparece',
  servicio_inexistente: 'Ya no ofrece un servicio',
  disponibilidad_medicamento: 'Disponibilidad de un medicamento',
});
