import {
  calcularEstado,
  distanciaMetros,
  ETIQUETAS_FUENTE,
  ETIQUETAS_SERVICIO,
  ETIQUETAS_TIPO,
  formatearDistancia,
} from '@tachira/shared';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { EstadoCarga } from '../components/EstadoCarga.jsx';
import { EtiquetaEstado } from '../components/EtiquetaEstado.jsx';
import { FormularioReporte } from '../components/FormularioReporte.jsx';
import { Historial } from '../components/Historial.jsx';
import { HorarioSemanal } from '../components/HorarioSemanal.jsx';
import { useApp } from '../contexto.js';
import { enlacesComoLlegar, enlaceTelefono, estiloDeTipo } from '../lib/tipos.js';

const fechaLarga = new Intl.DateTimeFormat('es-VE', {
  dateStyle: 'long',
  timeZone: 'America/Caracas',
});

/** Ficha completa de un establecimiento (F1.9 a F1.11). */
export function Ficha() {
  const { id } = useParams();
  const { search } = useLocation();
  const { directorio, ubicacion, ahora } = useApp();
  // El historial se pide solo cuando se abre.
  const [verHistorial, setVerHistorial] = useState(false);
  const volver = (
    <Link className="volver" to={`/${search}`}>
      ← Volver al directorio
    </Link>
  );

  const est = directorio.indice.obtener(id);
  if (!est) {
    return (
      <main className="ficha">
        {volver}
        <EstadoCarga directorio={directorio} />
        {directorio.estado === 'listo' && (
          <p className="vacio" role="alert">
            No encontramos este establecimiento. Puede que ya no esté en el directorio.
          </p>
        )}
      </main>
    );
  }

  const estado = calcularEstado(est, ahora);
  const { verificacion } = estado;
  const enlaces = enlacesComoLlegar(est);
  const distancia = formatearDistancia(distanciaMetros(ubicacion.origen, est));

  return (
    <main className="ficha">
      {volver}
      <p className="tarjeta-tipo">
        <span
          className="punto-tipo"
          style={{ background: estiloDeTipo(est.tipo).color }}
          aria-hidden="true"
        />
        {ETIQUETAS_TIPO[est.tipo] ?? est.tipo}
      </p>
      <h1>{est.nombre}</h1>
      <EtiquetaEstado estado={estado} conDetalle />

      {verificacion.vencida && (
        <p className="aviso aviso-vencido" role="alert">
          {verificacion.dias === null
            ? 'Estos datos nunca se han verificado.'
            : `Estos datos se verificaron hace ${verificacion.dias} días y pueden haber cambiado.`}{' '}
          Llama antes de ir.
        </p>
      )}

      <div className="ficha-acciones">
        {est.telefonos?.map((telefono) => (
          <a key={telefono} className="boton boton-principal" href={enlaceTelefono(telefono)}>
            Llamar al {telefono}
          </a>
        ))}
        <a className="boton" href={enlaces.google} target="_blank" rel="noreferrer">
          Cómo llegar
        </a>
      </div>
      <p className="ficha-enlaces">
        Abrir en <a href={enlaces.geo}>la app de mapas</a> o en{' '}
        <a href={enlaces.osm} target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
      </p>

      <dl className="ficha-datos">
        <dt>Dirección</dt>
        <dd>
          {est.direccion || 'Sin dirección registrada'}
          <span className="secundario">
            {' '}
            · a {distancia} {ubicacion.esAproximada ? 'del centro de San Cristóbal' : 'de ti'}
          </span>
        </dd>

        <dt>Teléfonos</dt>
        <dd>{est.telefonos?.length ? est.telefonos.join(' · ') : 'Sin teléfono registrado'}</dd>

        <dt>Servicios</dt>
        <dd>
          {est.servicios?.length ? (
            <ul className="chips">
              {est.servicios.map((s) => (
                <li key={s}>{ETIQUETAS_SERVICIO[s] ?? s}</li>
              ))}
            </ul>
          ) : (
            'Sin servicios registrados'
          )}
        </dd>

        <dt>Horario</dt>
        <dd>
          <HorarioSemanal est={est} ahora={ahora} />
        </dd>

        <dt>Verificación</dt>
        <dd>
          {verificacion.texto}
          {est.fechaVerificacion && (
            <span className="secundario">
              {' '}
              ({fechaLarga.format(new Date(est.fechaVerificacion))})
            </span>
          )}
        </dd>

        <dt>Fuente</dt>
        <dd>{ETIQUETAS_FUENTE[est.fuente] ?? est.fuente}</dd>
      </dl>

      {/* La clave reinicia los paneles al pasar de una ficha a otra. */}
      <details className="desplegable" key={`reporte-${est.id}`}>
        <summary>Reportar un cambio</summary>
        <p className="secundario">
          No necesitas cuenta. Un moderador revisará el reporte antes de cambiar la ficha.
        </p>
        <FormularioReporte est={est} />
      </details>
      <details
        className="desplegable"
        key={`historial-${est.id}`}
        onToggle={(e) => setVerHistorial(e.currentTarget.open)}
      >
        <summary>Historial de cambios</summary>
        {verHistorial && <Historial establecimientoId={est.id} />}
      </details>
    </main>
  );
}
