import { useState } from 'react';
import { Establecimientos } from '../components/admin/Establecimientos.jsx';
import { Usuarios } from '../components/admin/Usuarios.jsx';

const SECCIONES = { establecimientos: 'Establecimientos', usuarios: 'Cuentas' };

/** Panel de administración (F1.26): establecimientos y cuentas. */
export function Admin() {
  const [seccion, setSeccion] = useState('establecimientos');
  return (
    <main className="panel-gestion">
      <h1>Administración</h1>
      <div className="grupo-opciones" role="group" aria-label="Sección">
        {Object.entries(SECCIONES).map(([clave, titulo]) => (
          <button
            key={clave}
            type="button"
            className="opcion"
            aria-pressed={seccion === clave}
            onClick={() => setSeccion(clave)}
          >
            {titulo}
          </button>
        ))}
      </div>
      {seccion === 'establecimientos' ? <Establecimientos /> : <Usuarios />}
    </main>
  );
}
