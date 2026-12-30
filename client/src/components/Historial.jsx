import { ETIQUETAS_FUENTE } from '@tachira/shared';
import { useCallback } from 'react';
import { useSesion } from '../contexto.js';
import { useConsulta } from '../hooks/useConsulta.js';
import { ETIQUETAS_CAMPO, formatearFechaHora, formatearValor } from '../lib/cambios.js';

/**
 * Historial de cambios de un establecimiento (F1.14): campo, valor anterior, valor nuevo y origen.
 * @param {{ establecimientoId: number }} props
 */
export function Historial({ establecimientoId }) {
  const { pedir } = useSesion();
  const consultar = useCallback(
    () => pedir(`/establecimientos/${establecimientoId}/historial`),
    [pedir, establecimientoId],
  );
  const { datos, error, cargando } = useConsulta(consultar);

  if (cargando) return <p className="secundario">Cargando el historial…</p>;
  if (error) return <p role="alert">No se pudo cargar el historial. {error}</p>;
  if (datos.datos.length === 0)
    return <p className="secundario">Todavía no hay cambios registrados.</p>;

  return (
    <div className="tabla-desplazable">
      <table className="tabla">
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Campo</th>
            <th scope="col">Antes</th>
            <th scope="col">Después</th>
            <th scope="col">Origen</th>
          </tr>
        </thead>
        <tbody>
          {datos.datos.map((cambio) => (
            <tr key={cambio.id}>
              <td>{formatearFechaHora(cambio.fecha)}</td>
              <td>{ETIQUETAS_CAMPO[cambio.campo] ?? cambio.campo}</td>
              <td>{formatearValor(cambio.campo, cambio.valorAnterior)}</td>
              <td>{formatearValor(cambio.campo, cambio.valorNuevo)}</td>
              <td>
                {ETIQUETAS_FUENTE[cambio.origen?.fuente] ?? 'Sin dato'}
                {cambio.origen?.reporteId ? ` (reporte n.º ${cambio.origen.reporteId})` : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
