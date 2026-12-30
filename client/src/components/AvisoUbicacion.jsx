const MENSAJES = {
  denegada: 'No diste permiso de ubicación.',
  no_disponible: 'No se pudo obtener tu ubicación.',
};

/**
 * Avisa cuando las distancias no parten de la ubicación real del usuario (F1.8).
 * @param {{ ubicacion: ReturnType<import('../hooks/useUbicacion.js').useUbicacion> }} props
 */
export function AvisoUbicacion({ ubicacion }) {
  if (ubicacion.estado === 'ok') return null;
  if (ubicacion.estado === 'pidiendo') {
    return (
      <p className="aviso-ubicacion" role="status">
        Buscando tu ubicación…
      </p>
    );
  }
  return (
    <p className="aviso-ubicacion" role="status">
      {MENSAJES[ubicacion.estado]} Las distancias se miden desde el centro de San Cristóbal.{' '}
      <button type="button" className="enlace" onClick={ubicacion.reintentar}>
        Usar mi ubicación
      </button>
    </p>
  );
}
