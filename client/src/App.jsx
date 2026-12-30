import { useMemo } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { BannerSincronizacion } from './components/BannerSincronizacion.jsx';
import { Cabecera } from './components/Cabecera.jsx';
import { ContextoApp } from './contexto.js';
import { useAhora } from './hooks/useAhora.js';
import { useDirectorio } from './hooks/useDirectorio.js';
import { useUbicacion } from './hooks/useUbicacion.js';
import { ProveedorSesion } from './components/ProveedorSesion.jsx';
import { RutaProtegida } from './components/RutaProtegida.jsx';
import { Acceso } from './pages/Acceso.jsx';
import { Admin } from './pages/Admin.jsx';
import { Emergencia } from './pages/Emergencia.jsx';
import { Ficha } from './pages/Ficha.jsx';
import { Inicio } from './pages/Inicio.jsx';
import { Medicamentos } from './pages/Medicamentos.jsx';
import { MiCuenta } from './pages/MiCuenta.jsx';
import { Moderacion } from './pages/Moderacion.jsx';

function NoEncontrada() {
  return (
    <main className="ficha">
      <h1>Página no encontrada</h1>
      <Link to="/">Ir al directorio</Link>
    </main>
  );
}

/** Raíz de la app: carga el directorio una vez y lo comparte con todas las pantallas. */
export function App() {
  const directorio = useDirectorio();
  const ubicacion = useUbicacion();
  const ahora = useAhora();
  const valor = useMemo(() => ({ directorio, ubicacion, ahora }), [directorio, ubicacion, ahora]);

  return (
    <ProveedorSesion>
      <ContextoApp.Provider value={valor}>
        <div className="app">
          <Cabecera />
          <BannerSincronizacion directorio={directorio} />
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/establecimientos/:id" element={<Ficha />} />
            <Route path="/emergencia" element={<Emergencia />} />
            <Route path="/medicamentos" element={<Medicamentos />} />
            <Route path="/acceso" element={<Acceso />} />
            <Route
              path="/cuenta"
              element={
                <RutaProtegida roles={['institucion', 'moderador', 'admin']}>
                  <MiCuenta />
                </RutaProtegida>
              }
            />
            <Route
              path="/moderacion"
              element={
                <RutaProtegida roles={['moderador', 'admin']}>
                  <Moderacion />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin"
              element={
                <RutaProtegida roles={['admin']}>
                  <Admin />
                </RutaProtegida>
              }
            />
            <Route path="*" element={<NoEncontrada />} />
          </Routes>
        </div>
      </ContextoApp.Provider>
    </ProveedorSesion>
  );
}
