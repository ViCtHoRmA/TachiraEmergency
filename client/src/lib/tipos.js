/** Color y sigla de cada tipo de establecimiento, para los marcadores y las etiquetas. */
export const ESTILO_TIPO = Object.freeze({
  farmacia: { color: '#15803d', sigla: 'F' },
  hospital: { color: '#b91c1c', sigla: 'H' },
  clinica: { color: '#c2410c', sigla: 'C' },
  centro_diagnostico: { color: '#6d28d9', sigla: 'D' },
  laboratorio: { color: '#0e7490', sigla: 'L' },
  bomberos: { color: '#a16207', sigla: 'B' },
  ambulancia: { color: '#1d4ed8', sigla: 'A' },
});

const POR_DEFECTO = { color: '#4b5563', sigla: '?' };

export const estiloDeTipo = (tipo) => ESTILO_TIPO[tipo] ?? POR_DEFECTO;

/** Enlaces para llegar a un punto (F1.10). */
export function enlacesComoLlegar({ lat, lng }) {
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    osm: `https://www.openstreetmap.org/directions?to=${lat}%2C${lng}`,
    geo: `geo:${lat},${lng}`,
  };
}

/** Deja solo los dígitos y el «+» para un enlace `tel:`. */
export const enlaceTelefono = (telefono) => `tel:${String(telefono).replace(/[^\d+]/g, '')}`;
