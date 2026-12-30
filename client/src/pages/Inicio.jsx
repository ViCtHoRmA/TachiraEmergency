import { filtrarDirectorio, ordenarPorDistancia } from '@tachira/shared';
import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AvisoUbicacion } from '../components/AvisoUbicacion.jsx';
import { EstadoCarga } from '../components/EstadoCarga.jsx';
import { Filtros } from '../components/Filtros.jsx';
import { LimiteDeError } from '../components/LimiteDeError.jsx';
import { Lista } from '../components/Lista.jsx';
import { useApp } from '../contexto.js';
import { useFiltros } from '../hooks/useFiltros.js';

// Leaflet pesa: se carga aparte para que la lista aparezca antes.
const Mapa = lazy(() => import('../components/Mapa.jsx'));

/** Pantalla principal: filtros, lista ordenada por distancia y mapa sincronizados. */
export function Inicio() {
  const { directorio, ubicacion, ahora } = useApp();
  const [filtros, cambiarFiltros] = useFiltros();
  const { search } = useLocation();
  const [seleccionado, setSeleccionado] = useState(null);

  const resultados = useMemo(
    () =>
      ordenarPorDistancia(filtrarDirectorio(directorio.indice, filtros, ahora), ubicacion.origen),
    [directorio.indice, filtros, ahora, ubicacion.origen],
  );
  // La ficha recuerda los filtros para poder volver a los mismos resultados.
  const enlaceFicha = useCallback((id) => `/establecimientos/${id}${search}`, [search]);

  return (
    <main className="inicio">
      <section className="panel" aria-label="Resultados">
        <p className="aviso" role="note">
          Esta app no reemplaza la atención de emergencia.
        </p>
        <Filtros filtros={filtros} onCambiar={cambiarFiltros} />
        <AvisoUbicacion ubicacion={ubicacion} />
        <EstadoCarga directorio={directorio} />
        {directorio.estado === 'listo' && (
          <>
            <p className="conteo" role="status">
              {resultados.length === 1 ? '1 resultado' : `${resultados.length} resultados`}, del más
              cercano al más lejano
            </p>
            <Lista
              establecimientos={resultados}
              seleccionado={seleccionado}
              onSeleccionar={setSeleccionado}
              enlaceFicha={enlaceFicha}
              distanciaAproximada={ubicacion.esAproximada}
            />
          </>
        )}
      </section>
      <section className="zona-mapa" aria-label="Mapa">
        <LimiteDeError
          alternativa={
            <p className="vacio" role="alert">
              No se pudo cargar el mapa. La lista sigue disponible.
            </p>
          }
        >
          <Suspense fallback={<p className="vacio">Cargando el mapa…</p>}>
            <Mapa
              establecimientos={resultados}
              seleccionado={seleccionado}
              onSeleccionar={setSeleccionado}
              enlaceFicha={enlaceFicha}
              origen={ubicacion.origen}
              mostrarOrigen={!ubicacion.esAproximada}
            />
          </Suspense>
        </LimiteDeError>
      </section>
    </main>
  );
}
