const RADIO_TIERRA_M = 6371008.8;
const aRadianes = (grados) => (grados * Math.PI) / 180;

/**
 * Distancia en metros entre dos puntos sobre la superficie terrestre (fórmula de Haversine).
 * Se calcula en el dispositivo: la ubicación del usuario no se envía al servidor (F1.8).
 * @param {{lat: number, lng: number}} a
 * @param {{lat: number, lng: number}} b
 * @returns {number}
 */
export function distanciaMetros(a, b) {
  const dLat = aRadianes(b.lat - a.lat);
  const dLng = aRadianes(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aRadianes(a.lat)) * Math.cos(aRadianes(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Formatea una distancia para mostrarla: «350 m», «1,2 km», «15 km».
 * @param {number} metros
 * @returns {string}
 */
export function formatearDistancia(metros) {
  if (!Number.isFinite(metros)) return '';
  if (metros < 1000) return `${Math.round(metros / 10) * 10} m`;
  const km = metros / 1000;
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`;
}

/**
 * Indica si un punto está dentro de un bbox [sur, oeste, norte, este].
 * @param {{lat: number, lng: number}} punto
 * @param {readonly number[]} bbox
 */
export function dentroDeBbox(punto, [sur, oeste, norte, este]) {
  return punto.lat >= sur && punto.lat <= norte && punto.lng >= oeste && punto.lng <= este;
}

/**
 * Calcula el bbox [sur, oeste, norte, este] que encierra un círculo.
 * @param {{lat: number, lng: number}} centro
 * @param {number} radioMetros
 * @returns {number[]}
 */
export function bboxDesdeRadio(centro, radioMetros) {
  const dLat = (radioMetros / RADIO_TIERRA_M) * (180 / Math.PI);
  const dLng = dLat / Math.cos(aRadianes(centro.lat));
  return [centro.lat - dLat, centro.lng - dLng, centro.lat + dLat, centro.lng + dLng];
}
