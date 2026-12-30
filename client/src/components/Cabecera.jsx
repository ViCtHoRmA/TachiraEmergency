import { TELEFONO_EMERGENCIA } from '@tachira/shared';
import { Link, NavLink } from 'react-router-dom';

/** Cabecera con la navegación y el botón para llamar al 911, visible en toda la app (F1.19). */
export function Cabecera() {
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
      </nav>
      <a className="boton-emergencia" href={`tel:${TELEFONO_EMERGENCIA}`}>
        Llamar al {TELEFONO_EMERGENCIA}
      </a>
    </header>
  );
}
