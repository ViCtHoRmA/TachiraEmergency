import { BBOX_SAN_CRISTOBAL } from '@tachira/shared';
import { interpretarHorarioOsm } from './horarioOsm.js';

/** Nombre genérico para los servicios de auxilio que en OSM no tienen nombre. */
const NOMBRE_GENERICO = { bomberos: 'Estación de bomberos', ambulancia: 'Base de ambulancias' };

const ESPECIALIDADES = [
  [/paediatrics|pediatrics/, 'pediatria'],
  [/obstetrics|gynaecology|gynecology|maternity/, 'maternidad'],
  [/radiology|diagnostic_radiology/, 'rayos_x'],
  [/emergency/, 'urgencias'],
  [/laboratory|pathology|biochemistry|haematology/, 'laboratorio'],
];

/**
 * Construye la consulta de Overpass para el área indicada.
 * @param {readonly number[]} [bbox] [sur, oeste, norte, este]
 */
export function consultaOverpass(bbox = BBOX_SAN_CRISTOBAL) {
  const area = bbox.join(',');
  return `[out:json][timeout:90];
(
  nwr["amenity"~"^(pharmacy|hospital|clinic|doctors|fire_station)$"](${area});
  nwr["healthcare"](${area});
  nwr["emergency"="ambulance_station"](${area});
);
out center meta;`;
}

/**
 * Deduce el tipo de establecimiento a partir de las etiquetas de OSM.
 * Devuelve `null` para los tipos que el directorio no cubre (odontología, ópticas, etc.).
 * @param {Record<string, string>} tags
 */
export function tipoDesdeEtiquetas(tags) {
  const { amenity, healthcare, emergency } = tags;
  const especialidad = tags['healthcare:speciality'] ?? '';
  if (emergency === 'ambulance_station') return 'ambulancia';
  if (amenity === 'fire_station') return 'bomberos';
  if (amenity === 'pharmacy' || healthcare === 'pharmacy') return 'farmacia';
  if (amenity === 'hospital' || healthcare === 'hospital') return 'hospital';
  if (['laboratory', 'sample_collection', 'blood_bank', 'blood_donation'].includes(healthcare)) {
    return 'laboratorio';
  }
  if (healthcare === 'diagnostic' || /radiology|diagnostic/.test(especialidad)) {
    return 'centro_diagnostico';
  }
  if (
    ['clinic', 'doctors'].includes(amenity) ||
    ['clinic', 'doctor', 'centre'].includes(healthcare)
  ) {
    return 'clinica';
  }
  return null;
}

/** Deduce los servicios ofrecidos a partir de las etiquetas de OSM. */
export function serviciosDesdeEtiquetas(tags, tipo) {
  const servicios = new Set();
  if (tags.emergency === 'yes') servicios.add('urgencias');
  if (['blood_bank', 'blood_donation'].includes(tags.healthcare) || tags.blood_bank === 'yes') {
    servicios.add('banco_sangre');
  }
  if (tipo === 'laboratorio' && !servicios.has('banco_sangre')) servicios.add('laboratorio');
  const especialidad = tags['healthcare:speciality'] ?? '';
  for (const [patron, servicio] of ESPECIALIDADES) {
    if (patron.test(especialidad)) servicios.add(servicio);
  }
  return [...servicios];
}

/** Reúne y limpia los teléfonos de las etiquetas `phone`, `contact:phone` y similares. */
export function telefonosDesdeEtiquetas(tags) {
  const crudos = [tags.phone, tags['contact:phone'], tags['contact:mobile'], tags['phone:mobile']]
    .filter(Boolean)
    .flatMap((valor) => valor.split(/[;,/]/));
  const limpios = crudos
    .map((t) => t.replace(/[^\d+]/g, ''))
    .filter((t) => t.replace(/\D/g, '').length >= 7);
  return [...new Set(limpios)];
}

/** Arma la dirección a partir de las etiquetas `addr:*`. */
export function direccionDesdeEtiquetas(tags) {
  if (tags['addr:full']) return tags['addr:full'].trim();
  const partes = [
    [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' '),
    tags['addr:suburb'] ?? tags['addr:neighbourhood'],
    tags['addr:city'],
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(', ') : null;
}

/**
 * Convierte un elemento de Overpass en un establecimiento listo para guardar.
 * Devuelve `null` si el elemento no se puede usar (sin coordenadas, de un tipo no cubierto o
 * sin nombre, salvo bomberos y ambulancias, que reciben un nombre genérico).
 *
 * Como fecha de verificación se usa la última edición del elemento en OSM: es la mejor
 * aproximación disponible de cuándo alguien revisó el dato.
 *
 * @param {object} elemento elemento de la respuesta de Overpass (`out center meta`)
 */
export function normalizarElemento(elemento) {
  const tags = elemento?.tags ?? {};
  const lat = elemento?.lat ?? elemento?.center?.lat;
  const lng = elemento?.lon ?? elemento?.center?.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const tipo = tipoDesdeEtiquetas(tags);
  if (!tipo) return null;

  const nombre = (
    tags.name ??
    tags['name:es'] ??
    tags.official_name ??
    NOMBRE_GENERICO[tipo]
  )?.trim();
  if (!nombre) return null;

  const horarioOsm = interpretarHorarioOsm(tags.opening_hours);
  const fecha = elemento.timestamp ? new Date(elemento.timestamp) : null;

  return {
    osmId: `${elemento.type}/${elemento.id}`,
    nombre,
    tipo,
    direccion: direccionDesdeEtiquetas(tags),
    lat,
    lng,
    telefonos: telefonosDesdeEtiquetas(tags),
    servicios: serviciosDesdeEtiquetas(tags, tipo),
    es24h: horarioOsm?.es24h ?? false,
    horario: horarioOsm?.horario ?? null,
    fechaVerificacion: fecha && !Number.isNaN(fecha.getTime()) ? fecha : null,
  };
}

/**
 * Normaliza todos los elementos de una respuesta de Overpass, sin repetir `osm_id`.
 * @param {{ elements?: object[] }} respuesta
 */
export function normalizarRespuesta(respuesta) {
  const porId = new Map();
  for (const elemento of respuesta?.elements ?? []) {
    const est = normalizarElemento(elemento);
    if (est) porId.set(est.osmId, est);
  }
  return [...porId.values()];
}
