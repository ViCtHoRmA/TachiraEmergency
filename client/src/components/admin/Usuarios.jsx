import { ROLES } from '@tachira/shared';
import { useCallback, useMemo, useState } from 'react';
import { useApp, useSesion } from '../../contexto.js';
import { useConsulta } from '../../hooks/useConsulta.js';
import { ETIQUETAS_ROL } from '../../lib/cambios.js';

const VACIO = { email: '', password: '', rol: 'moderador', establecimientoId: '' };

/** Cuentas del personal: aprobar solicitudes de institución, activar, desactivar y crear (F1.16). */
export function Usuarios() {
  const { pedir, usuario: yo } = useSesion();
  const { directorio } = useApp();
  const [nuevo, setNuevo] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const consultar = useCallback(() => pedir('/usuarios'), [pedir]);
  const { datos, error, recargar } = useConsulta(consultar);

  const establecimientos = useMemo(
    () => [...directorio.indice.todos()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [directorio.indice],
  );
  const nombreDe = (id) => directorio.indice.obtener(id)?.nombre ?? `Establecimiento n.º ${id}`;

  async function ejecutar(peticion, texto) {
    setOcupado(true);
    setAviso(null);
    try {
      await peticion();
      setAviso({ tipo: 'exito', texto });
      recargar();
      return true;
    } catch (fallo) {
      const detalle = fallo.detalles
        ?.map?.((d) => d.mensaje)
        .filter(Boolean)
        .join(' ');
      setAviso({ tipo: 'error', texto: [fallo.message, detalle].filter(Boolean).join(' ') });
      return false;
    } finally {
      setOcupado(false);
    }
  }

  const cambiarActivo = (usuario, activo) =>
    ejecutar(
      () => pedir(`/usuarios/${usuario.id}`, { metodo: 'PATCH', cuerpo: { activo } }),
      activo
        ? `La cuenta de ${usuario.email} ya puede entrar.`
        : `La cuenta de ${usuario.email} quedó desactivada.`,
    );

  async function crear(evento) {
    evento.preventDefault();
    if (nuevo.rol === 'institucion' && !nuevo.establecimientoId) {
      setAviso({ tipo: 'error', texto: 'Una cuenta de institución necesita un establecimiento.' });
      return;
    }
    const creado = await ejecutar(
      () =>
        pedir('/usuarios', {
          metodo: 'POST',
          cuerpo: {
            email: nuevo.email,
            password: nuevo.password,
            rol: nuevo.rol,
            establecimientoId: nuevo.rol === 'institucion' ? Number(nuevo.establecimientoId) : null,
          },
        }),
      `Se creó la cuenta de ${nuevo.email}.`,
    );
    if (creado) setNuevo(null);
  }

  const cambiar = (campo) => (e) => setNuevo((n) => ({ ...n, [campo]: e.target.value }));

  return (
    <section aria-label="Usuarios">
      {aviso && (
        <p
          className={aviso.tipo === 'exito' ? 'aviso-exito' : 'aviso aviso-vencido'}
          role={aviso.tipo === 'exito' ? 'status' : 'alert'}
        >
          {aviso.texto}
        </p>
      )}

      {nuevo ? (
        <form className="formulario" onSubmit={crear}>
          <h2>Nueva cuenta</h2>
          <div className="campo">
            <label htmlFor="usuario-email">Correo electrónico</label>
            <input
              id="usuario-email"
              type="email"
              required
              value={nuevo.email}
              onChange={cambiar('email')}
            />
          </div>
          <div className="campo">
            <label htmlFor="usuario-password">Contraseña inicial</label>
            <input
              id="usuario-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={nuevo.password}
              onChange={cambiar('password')}
            />
            <p className="ayuda">Mínimo 8 caracteres.</p>
          </div>
          <div className="campo">
            <label htmlFor="usuario-rol">Rol</label>
            <select id="usuario-rol" value={nuevo.rol} onChange={cambiar('rol')}>
              {ROLES.map((rol) => (
                <option key={rol} value={rol}>
                  {ETIQUETAS_ROL[rol]}
                </option>
              ))}
            </select>
          </div>
          {nuevo.rol === 'institucion' && (
            <div className="campo">
              <label htmlFor="usuario-establecimiento">Establecimiento</label>
              <select
                id="usuario-establecimiento"
                value={nuevo.establecimientoId}
                onChange={cambiar('establecimientoId')}
              >
                <option value="">Elige un establecimiento</option>
                {establecimientos.map((est) => (
                  <option key={est.id} value={est.id}>
                    {est.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="tarjeta-botones">
            <button type="submit" className="boton boton-principal" disabled={ocupado}>
              Crear cuenta
            </button>
            <button type="button" className="boton" onClick={() => setNuevo(null)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="barra-gestion">
          <button type="button" className="boton boton-principal" onClick={() => setNuevo(VACIO)}>
            Nueva cuenta
          </button>
        </div>
      )}

      {error && <p role="alert">No se pudieron cargar las cuentas. {error}</p>}
      {!datos && !error && <p className="secundario">Cargando las cuentas…</p>}
      {datos && (
        <div className="tabla-desplazable">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Correo</th>
                <th scope="col">Rol</th>
                <th scope="col">Establecimiento</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {datos.datos.map((usuario) => (
                <tr key={usuario.id} className={usuario.activo ? undefined : 'fila-inactiva'}>
                  <th scope="row">{usuario.email}</th>
                  <td>{ETIQUETAS_ROL[usuario.rol] ?? usuario.rol}</td>
                  <td>
                    {usuario.establecimientoId ? nombreDe(usuario.establecimientoId) : 'Ninguno'}
                  </td>
                  <td>{usuario.activo ? 'Activa' : 'Pendiente o desactivada'}</td>
                  <td>
                    {usuario.id === yo.id ? (
                      <span className="secundario">Tu cuenta</span>
                    ) : usuario.activo ? (
                      <button
                        type="button"
                        className="enlace enlace-peligro"
                        disabled={ocupado}
                        onClick={() => cambiarActivo(usuario, false)}
                      >
                        Desactivar
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="enlace"
                        disabled={ocupado}
                        onClick={() => cambiarActivo(usuario, true)}
                      >
                        Aprobar y activar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
