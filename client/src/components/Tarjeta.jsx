import { ETIQUETAS_TIPO, formatearDistancia } from '@tachira/shared';
import { Link } from 'react-router-dom';
import { enlaceTelefono, estiloDeTipo } from '../lib/tipos.js';
import { EtiquetaEstado } from './EtiquetaEstado.jsx';

/**
 * Resumen de un establecimiento: nombre, tipo, distancia, estado y acciones rápidas.
 * @param {{ est: object, enlaceFicha: string, distanciaAproximada?: boolean }} props
 */
export function Tarjeta({ est, enlaceFicha, distanciaAproximada = false }) {
  const { color } = estiloDeTipo(est.tipo);
  const telefono = est.telefonos?.[0];
  return (
    <div className="tarjeta-cuerpo">
      <p className="tarjeta-tipo">
        <span className="punto-tipo" style={{ background: color }} aria-hidden="true" />
        {ETIQUETAS_TIPO[est.tipo] ?? est.tipo}
        {Number.isFinite(est.distancia) && (
          <span className="tarjeta-distancia">
            {distanciaAproximada ? 'a ' : ''}
            {formatearDistancia(est.distancia)}
            {distanciaAproximada ? ' del centro' : ''}
          </span>
        )}
      </p>
      <h3 className="tarjeta-nombre">{est.nombre}</h3>
      <EtiquetaEstado estado={est.estado} conDetalle />
      <p className="tarjeta-acciones">
        <Link to={enlaceFicha}>Ver ficha</Link>
        {telefono && <a href={enlaceTelefono(telefono)}>Llamar</a>}
      </p>
    </div>
  );
}
