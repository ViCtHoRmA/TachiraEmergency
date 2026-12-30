import { Navigate, useLocation } from 'react-router-dom';
import { useSesion } from '../contexto.js';

/**
 * Muestra el contenido solo a los roles indicados; el resto va a la pantalla de acceso.
 * La API vuelve a comprobar el rol en cada petición: esto solo evita mostrar pantallas inútiles.
 * @param {{ roles: string[], children: import('react').ReactNode }} props
 */
export function RutaProtegida({ roles, children }) {
  const { usuario } = useSesion();
  const { pathname } = useLocation();
  if (!usuario) return <Navigate to="/acceso" replace state={{ destino: pathname }} />;
  if (!roles.includes(usuario.rol)) {
    return (
      <main className="ficha">
        <h1>Sin permiso</h1>
        <p>Tu cuenta no tiene acceso a esta sección.</p>
      </main>
    );
  }
  return children;
}
