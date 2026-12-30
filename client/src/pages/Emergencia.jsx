import {
  ETIQUETAS_TIPO,
  formatearDistancia,
  TELEFONO_EMERGENCIA,
  vistaDeEmergencia,
} from '@tachira/shared';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AvisoUbicacion } from '../components/AvisoUbicacion.jsx';
import { EstadoCarga } from '../components/EstadoCarga.jsx';
import { EtiquetaEstado } from '../components/EtiquetaEstado.jsx';
import { useApp } from '../contexto.js';
import { enlacesComoLlegar, enlaceTelefono } from '../lib/tipos.js';

/** Vista de emergencia (F1.20): lo más cercano de cada grupo, con estado y botón de llamada. */
export function Emergencia() {
  const { directorio, ubicacion, ahora } = useApp();
  const grupos = useMemo(
    () => vistaDeEmergencia(directorio.indice.todos(), ubicacion.origen, { n: 3, ahora }),
    [directorio.indice, ubicacion.origen, ahora],
  );

  return (
    <main className="emergencia">
      <h1>Emergencia</h1>
      <a className="boton-emergencia boton-emergencia-grande" href={`tel:${TELEFONO_EMERGENCIA}`}>
        Llamar al {TELEFONO_EMERGENCIA}
      </a>
      <p className="aviso" role="note">
        Esta app no reemplaza la atención de emergencia.
      </p>
      <AvisoUbicacion ubicacion={ubicacion} />
      <EstadoCarga directorio={directorio} />

      {directorio.estado === 'listo' &&
        grupos.map((grupo) => (
          <section key={grupo.clave} aria-labelledby={`grupo-${grupo.clave}`}>
            <h2 id={`grupo-${grupo.clave}`}>{grupo.titulo}</h2>
            {grupo.establecimientos.length === 0 ? (
              <p className="vacio">No hay establecimientos de este tipo en el directorio.</p>
            ) : (
              <ul className="lista">
                {grupo.establecimientos.map((est) => (
                  <li key={est.id} className="tarjeta tarjeta-emergencia">
                    <div className="tarjeta-cuerpo">
                      <p className="tarjeta-tipo">
                        {ETIQUETAS_TIPO[est.tipo] ?? est.tipo}
                        <span className="tarjeta-distancia">
                          a {formatearDistancia(est.distancia)}
                          {ubicacion.esAproximada ? ' del centro' : ''}
                        </span>
                      </p>
                      <h3 className="tarjeta-nombre">
                        <Link to={`/establecimientos/${est.id}`}>{est.nombre}</Link>
                      </h3>
                      <EtiquetaEstado estado={est.estado} conDetalle />
                    </div>
                    <div className="tarjeta-botones">
                      {est.telefonos?.[0] ? (
                        <a
                          className="boton boton-principal"
                          href={enlaceTelefono(est.telefonos[0])}
                        >
                          Llamar
                        </a>
                      ) : (
                        <span className="secundario">Sin teléfono</span>
                      )}
                      <a
                        className="boton"
                        href={enlacesComoLlegar(est).google}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Cómo llegar
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
    </main>
  );
}
