import { ETIQUETAS_ROL } from '../lib/cambios.js';
import { Link } from 'react-router-dom';
import { useApp, useSesion } from '../contexto.js';

/** Datos de la cuenta y, para una institución, su establecimiento vinculado (F1.16). */
export function MiCuenta() {
  const { usuario } = useSesion();
  const { directorio } = useApp();
  const est = usuario.establecimientoId
    ? directorio.indice.obtener(usuario.establecimientoId)
    : null;

  return (
    <main className="ficha">
      <h1>Mi cuenta</h1>
      <dl className="ficha-datos">
        <dt>Correo</dt>
        <dd>{usuario.email}</dd>
        <dt>Rol</dt>
        <dd>{ETIQUETAS_ROL[usuario.rol] ?? usuario.rol}</dd>
        {usuario.rol === 'institucion' && (
          <>
            <dt>Establecimiento a tu cargo</dt>
            <dd>
              {est ? (
                <Link to={`/establecimientos/${est.id}`}>{est.nombre}</Link>
              ) : (
                'No está disponible en el directorio.'
              )}
            </dd>
          </>
        )}
      </dl>
      {est && (
        <p>
          Si algún dato cambió, abre la ficha y usa «Reportar un cambio»: un moderador lo revisará.
        </p>
      )}
    </main>
  );
}
