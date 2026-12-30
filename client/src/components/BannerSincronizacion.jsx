import { formatearFechaHora } from '../lib/cambios.js';

/**
 * Fecha de la última sincronización del directorio y aviso cuando se muestran datos guardados
 * porque no hay conexión (F1.23).
 * @param {{ directorio: ReturnType<import('../hooks/useDirectorio.js').useDirectorio> }} props
 */
export function BannerSincronizacion({ directorio }) {
  if (directorio.estado !== 'listo' || !directorio.sincronizadoEn) return null;
  const fecha = formatearFechaHora(directorio.sincronizadoEn);

  if (directorio.origen === 'guardado') {
    return (
      <div className="banner-sincronizacion banner-sin-conexion" role="status">
        <p>
          <strong>Sin conexión.</strong> Ves los datos guardados el {fecha}; pueden haber cambiado.
        </p>
        <button type="button" className="boton" onClick={directorio.recargar}>
          Reintentar
        </button>
      </div>
    );
  }
  return (
    <p className="banner-sincronizacion">
      Directorio actualizado el {fecha}. Queda guardado para usarlo sin conexión.
    </p>
  );
}
