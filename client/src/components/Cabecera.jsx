import { TELEFONO_EMERGENCIA } from '@tachira/shared';
import { Link, NavLink } from 'react-router-dom';
import { useSesion } from '../contexto.js';

/** Cabecera con la navegación y el botón para llamar al 911, visible en toda la app (F1.19). */
export function Cabecera() {
  const { usuario, salir } = useSesion();
  const rol = usuario?.rol;
  return (
    <header className="cabecera">
      <Link className="marca" to="/">
        Táchira Emergencia
      </Link>
      <nav className="navegacion" aria-label="Principal">
        <NavLink to="/" end>
          Directorio
        </NavLink>
        <NavLink to="/emergencia">Emergencia</NavLink>
        <NavLink to="/medicamentos">Medicamentos</NavLink>
        {(rol === 'moderador' || rol === 'admin') && <NavLink to="/moderacion">Moderación</NavLink>}
        {rol === 'admin' && <NavLink to="/admin">Administración</NavLink>}
        {usuario ? (
          <>
            <NavLink to="/cuenta">Mi cuenta</NavLink>
            <button type="button" className="enlace" onClick={salir}>
              Salir
            </button>
          </>
        ) : (
          <NavLink to="/acceso">Entrar</NavLink>
        )}
      </nav>
      <a className="boton-emergencia" href={`tel:${TELEFONO_EMERGENCIA}`}>
        Llamar al {TELEFONO_EMERGENCIA}
      </a>
    </header>
  );
}
