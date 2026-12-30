import { ESTADOS_REPORTE, ETIQUETAS_TIPO_REPORTE, Pila } from '@tachira/shared';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useSesion } from '../contexto.js';
import { useConsulta } from '../hooks/useConsulta.js';
import { describirPropuesta, formatearFechaHora } from '../lib/cambios.js';

const TITULOS = { pendiente: 'Pendientes', aprobado: 'Aprobados', rechazado: 'Rechazados' };

/**
 * Cola de moderación (F1.13): los reportes pendientes llegan en orden de llegada y solo el
 * primero se puede resolver. Los ya resueltos se pueden deshacer.
 *
 * Las resoluciones de esta sesión se guardan en una `Pila`: «Deshacer mi última acción» saca
 * la más reciente, que es el orden en que la API permite revertir cambios encadenados.
 */
export function Moderacion() {
  const { pedir } = useSesion();
  const { directorio } = useApp();
  const [estado, setEstado] = useState('pendiente');
  const [comentario, setComentario] = useState('');
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const acciones = useRef(new Pila());
  const [ultima, setUltima] = useState(null);

  const consultar = useCallback(() => pedir(`/reportes?estado=${estado}`), [pedir, estado]);
  const { datos, error, cargando, recargar } = useConsulta(consultar);

  async function resolver(reporte, accion) {
    setOcupado(true);
    setAviso(null);
    try {
      await pedir(`/reportes/${reporte.id}/${accion}`, {
        metodo: 'POST',
        cuerpo:
          accion === 'deshacer' || !comentario.trim()
            ? undefined
            : { comentario: comentario.trim() },
      });
      setComentario('');
      if (accion === 'deshacer') {
        // Si se deshizo desde la lista, la acción también sale de la pila.
        const resto = acciones.current
          .aArreglo()
          .filter((r) => r.id !== reporte.id)
          .reverse();
        acciones.current.vaciar();
        resto.forEach((r) => acciones.current.apilar(r));
      } else {
        acciones.current.apilar(reporte);
      }
      setUltima(acciones.current.cima() ?? null);
      setAviso({
        tipo: 'exito',
        texto: {
          aprobar: 'Reporte aprobado: el cambio ya está en la ficha.',
          rechazar: 'Reporte rechazado.',
          deshacer: 'Resolución deshecha: el reporte volvió a la cola.',
        }[accion],
      });
      // La aprobación (o deshacerla) cambia el directorio que ven todos.
      directorio.recargar();
    } catch (fallo) {
      setAviso({ tipo: 'error', texto: fallo.message });
    } finally {
      setOcupado(false);
      recargar();
    }
  }

  const reportes = datos?.datos ?? [];

  return (
    <main className="panel-gestion">
      <h1>Moderación</h1>
      <div className="grupo-opciones" role="group" aria-label="Estado de los reportes">
        {ESTADOS_REPORTE.map((e) => (
          <button
            key={e}
            type="button"
            className="opcion"
            aria-pressed={estado === e}
            onClick={() => {
              setEstado(e);
              setAviso(null);
            }}
          >
            {TITULOS[e]}
          </button>
        ))}
      </div>

      {aviso && (
        <p
          className={aviso.tipo === 'exito' ? 'aviso-exito' : 'aviso aviso-vencido'}
          role={aviso.tipo === 'exito' ? 'status' : 'alert'}
        >
          {aviso.texto}
        </p>
      )}
      {ultima && (
        <p>
          <button
            type="button"
            className="boton"
            disabled={ocupado}
            onClick={() => resolver(ultima, 'deshacer')}
          >
            Deshacer mi última acción (reporte n.º {ultima.id})
          </button>
        </p>
      )}
      {error && <p role="alert">No se pudieron cargar los reportes. {error}</p>}
      {cargando && !datos && <p className="secundario">Cargando los reportes…</p>}
      {datos && !cargando && reportes.length === 0 && (
        <p className="vacio">
          {estado === 'pendiente'
            ? 'No hay reportes pendientes.'
            : 'No hay reportes en este estado.'}
        </p>
      )}
      {estado === 'pendiente' && datos?.total > 0 && !cargando && (
        <p className="conteo">
          {datos.total === 1 ? '1 reporte en cola' : `${datos.total} reportes en cola`}, del más
          antiguo al más reciente. Se resuelven en orden.
        </p>
      )}

      {!cargando && (
        <ol className="lista">
          {reportes.map((reporte, posicion) => {
            const esTurno = estado === 'pendiente' && posicion === 0;
            return (
              <li key={reporte.id} className="tarjeta tarjeta-reporte">
                <p className="tarjeta-tipo">
                  Reporte n.º {reporte.id} · {formatearFechaHora(reporte.creadoEn)}
                </p>
                <h2 className="tarjeta-nombre">
                  {ETIQUETAS_TIPO_REPORTE[reporte.tipo]}:{' '}
                  {directorio.indice.obtener(reporte.establecimientoId) ? (
                    <Link to={`/establecimientos/${reporte.establecimientoId}`}>
                      {reporte.establecimientoNombre}
                    </Link>
                  ) : (
                    // Dado de baja: ya no tiene ficha pública.
                    `${reporte.establecimientoNombre} (dado de baja)`
                  )}
                </h2>
                <p>{describirPropuesta(reporte)}</p>
                {reporte.comentario && <p className="cita">«{reporte.comentario}»</p>}
                {reporte.comentarioModeracion && (
                  <p className="secundario">
                    Comentario del moderador: {reporte.comentarioModeracion}
                  </p>
                )}

                {esTurno && (
                  <>
                    <div className="campo">
                      <label htmlFor="comentario-moderacion">Comentario (opcional)</label>
                      <textarea
                        id="comentario-moderacion"
                        rows={2}
                        maxLength={500}
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                      />
                    </div>
                    <div className="tarjeta-botones">
                      <button
                        type="button"
                        className="boton boton-principal"
                        disabled={ocupado}
                        onClick={() => resolver(reporte, 'aprobar')}
                      >
                        Aprobar
                      </button>
                      <button
                        type="button"
                        className="boton"
                        disabled={ocupado}
                        onClick={() => resolver(reporte, 'rechazar')}
                      >
                        Rechazar
                      </button>
                    </div>
                  </>
                )}
                {estado !== 'pendiente' && (
                  <div className="tarjeta-botones">
                    <span className="secundario">
                      Resuelto el {formatearFechaHora(reporte.resueltoEn)}
                    </span>
                    <button
                      type="button"
                      className="boton"
                      disabled={ocupado}
                      onClick={() => resolver(reporte, 'deshacer')}
                    >
                      Deshacer
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
