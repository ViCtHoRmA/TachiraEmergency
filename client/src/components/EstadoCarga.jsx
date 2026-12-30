/**
 * Mensaje mientras se descarga el directorio o si la descarga falla.
 * @param {{ directorio: ReturnType<import('../hooks/useDirectorio.js').useDirectorio> }} props
 */
export function EstadoCarga({ directorio }) {
  if (directorio.estado === 'cargando') {
    return (
      <p className="vacio" role="status">
        Cargando el directorio…
      </p>
    );
  }
  if (directorio.estado === 'error') {
    return (
      <div className="vacio" role="alert">
        <p>No se pudo cargar el directorio. {directorio.error}</p>
        <button type="button" className="boton" onClick={directorio.recargar}>
          Reintentar
        </button>
      </div>
    );
  }
  return null;
}
