import { ETIQUETAS_FUENTE, ETIQUETAS_TIPO, normalizarTexto } from '@tachira/shared';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useSesion } from '../../contexto.js';
import { useConsulta } from '../../hooks/useConsulta.js';
import { descargarEstablecimientos } from '../../services/api.js';
import { FormularioEstablecimiento } from './FormularioEstablecimiento.jsx';

/** Alta, edición, baja lógica y «Marcar como verificado» de establecimientos (F1.26). */
export function Establecimientos() {
  const { pedir } = useSesion();
  const { directorio } = useApp();
  const [busqueda, setBusqueda] = useState('');
  // `null`: lista; 'nuevo': alta; un objeto: edición de ese establecimiento.
  const [edicion, setEdicion] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const consultar = useCallback(
    () => descargarEstablecimientos(pedir, { consulta: 'incluirInactivos=true' }),
    [pedir],
  );
  const { datos, error, recargar } = useConsulta(consultar);

  const visibles = useMemo(() => {
    const texto = normalizarTexto(busqueda);
    return (datos ?? [])
      .filter((est) => normalizarTexto(est.nombre).includes(texto))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [datos, busqueda]);

  /** Tras un cambio se actualizan la tabla y el directorio público. */
  function refrescar(texto) {
    setAviso({ tipo: 'exito', texto });
    recargar();
    directorio.recargar();
  }

  async function ejecutar(peticion, texto) {
    setOcupado(true);
    setAviso(null);
    try {
      await peticion();
      refrescar(texto);
    } catch (fallo) {
      setAviso({ tipo: 'error', texto: fallo.message });
    } finally {
      setOcupado(false);
    }
  }

  async function guardar(campos) {
    if (edicion === 'nuevo') {
      await pedir('/establecimientos', { metodo: 'POST', cuerpo: campos });
    } else {
      await pedir(`/establecimientos/${edicion.id}`, { metodo: 'PATCH', cuerpo: campos });
    }
    setEdicion(null);
    // Al editar solo llegan los campos modificados: el nombre puede no estar entre ellos.
    refrescar(`Se guardó «${campos.nombre ?? edicion.nombre}».`);
  }

  if (edicion) {
    return (
      <FormularioEstablecimiento
        est={edicion === 'nuevo' ? undefined : edicion}
        onGuardar={guardar}
        onCancelar={() => setEdicion(null)}
      />
    );
  }

  return (
    <section aria-label="Establecimientos">
      <div className="barra-gestion">
        <label className="buscador">
          <span className="solo-lectores">Buscar establecimiento</span>
          <input
            type="search"
            placeholder="Buscar por nombre"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </label>
        <button type="button" className="boton boton-principal" onClick={() => setEdicion('nuevo')}>
          Nuevo establecimiento
        </button>
      </div>
      {aviso && (
        <p
          className={aviso.tipo === 'exito' ? 'aviso-exito' : 'aviso aviso-vencido'}
          role={aviso.tipo === 'exito' ? 'status' : 'alert'}
        >
          {aviso.texto}
        </p>
      )}
      {error && <p role="alert">No se pudieron cargar los establecimientos. {error}</p>}
      {!datos && !error && <p className="secundario">Cargando los establecimientos…</p>}
      {datos && (
        <>
          <p className="conteo">
            {visibles.length} de {datos.length} establecimientos
          </p>
          <div className="tabla-desplazable">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Fuente</th>
                  <th scope="col">Verificación</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((est) => (
                  <tr key={est.id} className={est.activo ? undefined : 'fila-inactiva'}>
                    <th scope="row">
                      {est.activo ? (
                        <Link to={`/establecimientos/${est.id}`}>{est.nombre}</Link>
                      ) : (
                        `${est.nombre} (dado de baja)`
                      )}
                    </th>
                    <td>{ETIQUETAS_TIPO[est.tipo] ?? est.tipo}</td>
                    <td>{ETIQUETAS_FUENTE[est.fuente] ?? est.fuente}</td>
                    <td>{est.estado?.verificacion?.texto ?? 'Sin dato'}</td>
                    <td>
                      <div className="acciones-fila">
                        <button type="button" className="enlace" onClick={() => setEdicion(est)}>
                          Editar
                        </button>
                        {est.activo ? (
                          <>
                            <button
                              type="button"
                              className="enlace"
                              disabled={ocupado}
                              onClick={() =>
                                ejecutar(
                                  () =>
                                    pedir(`/establecimientos/${est.id}/verificar`, {
                                      metodo: 'POST',
                                    }),
                                  `«${est.nombre}» quedó marcado como verificado hoy.`,
                                )
                              }
                            >
                              Marcar como verificado
                            </button>
                            <button
                              type="button"
                              className="enlace enlace-peligro"
                              disabled={ocupado}
                              onClick={() => {
                                if (
                                  !window.confirm(
                                    `¿Dar de baja «${est.nombre}»? Dejará de verse en el directorio.`,
                                  )
                                )
                                  return;
                                ejecutar(
                                  () => pedir(`/establecimientos/${est.id}`, { metodo: 'DELETE' }),
                                  `«${est.nombre}» se dio de baja. Puedes reactivarlo desde esta tabla.`,
                                );
                              }}
                            >
                              Dar de baja
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="enlace"
                            disabled={ocupado}
                            onClick={() =>
                              ejecutar(
                                () =>
                                  pedir(`/establecimientos/${est.id}`, {
                                    metodo: 'PATCH',
                                    cuerpo: { activo: true },
                                  }),
                                `«${est.nombre}» vuelve a estar en el directorio.`,
                              )
                            }
                          >
                            Reactivar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
