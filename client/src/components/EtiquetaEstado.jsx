/**
 * Estado actual de un establecimiento. Siempre lleva texto, no solo color.
 * @param {{ estado: ReturnType<import('@tachira/shared').calcularEstado>, conDetalle?: boolean }} props
 */
export function EtiquetaEstado({ estado, conDetalle = false }) {
  return (
    <span className="estado">
      <span className={`estado-etiqueta estado-${estado.codigo}`}>{estado.etiqueta}</span>
      {conDetalle && <span className="estado-detalle">{estado.detalle}</span>}
    </span>
  );
}
