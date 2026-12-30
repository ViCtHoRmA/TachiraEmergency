import { useEffect, useRef } from 'react';
import { Tarjeta } from './Tarjeta.jsx';

/**
 * Lista de resultados ordenada por distancia, sincronizada con el mapa (F1.2): el
 * establecimiento seleccionado se resalta y se desplaza a la vista.
 *
 * @param {{ establecimientos: object[], seleccionado: number | null,
 *   onSeleccionar: (id: number) => void, enlaceFicha: (id: number) => string,
 *   distanciaAproximada: boolean }} props
 */
export function Lista({
  establecimientos,
  seleccionado,
  onSeleccionar,
  enlaceFicha,
  distanciaAproximada,
}) {
  const elementos = useRef(new Map());

  useEffect(() => {
    elementos.current.get(seleccionado)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [seleccionado]);

  if (establecimientos.length === 0) {
    return <p className="vacio">Ningún establecimiento coincide con la búsqueda.</p>;
  }

  return (
    <ul className="lista">
      {establecimientos.map((est) => (
        <li
          key={est.id}
          ref={(nodo) => {
            if (nodo) elementos.current.set(est.id, nodo);
            else elementos.current.delete(est.id);
          }}
          className={`tarjeta${est.id === seleccionado ? ' tarjeta-seleccionada' : ''}`}
          aria-current={est.id === seleccionado ? 'true' : undefined}
        >
          <Tarjeta
            est={est}
            seleccionado={est.id === seleccionado}
            onSeleccionar={() => onSeleccionar(est.id)}
            enlaceFicha={enlaceFicha(est.id)}
            distanciaAproximada={distanciaAproximada}
          />
        </li>
      ))}
    </ul>
  );
}
