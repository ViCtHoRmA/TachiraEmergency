import {
  ETIQUETAS_SERVICIO,
  ETIQUETAS_TIPO_REPORTE,
  horarioATextos,
  SERVICIOS,
  textosAHorario,
  TIPOS_REPORTE,
} from '@tachira/shared';
import { useState } from 'react';
import { pedir } from '../services/api.js';
import { EditorHorario } from './EditorHorario.jsx';

const separarTelefonos = (texto) =>
  texto
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);

/**
 * Formulario para reportar un cambio en un establecimiento, sin cuenta (F1.12). El reporte
 * queda pendiente hasta que un moderador lo revise.
 * @param {{ est: object }} props
 */
export function FormularioReporte({ est }) {
  const [tipo, setTipo] = useState(TIPOS_REPORTE[0]);
  const [es24h, setEs24h] = useState(Boolean(est.es24h));
  const [textos, setTextos] = useState(() => horarioATextos(est.horario));
  const [telefonos, setTelefonos] = useState((est.telefonos ?? []).join(', '));
  const [servicio, setServicio] = useState('');
  const [medicamento, setMedicamento] = useState('');
  const [disponible, setDisponible] = useState(true);
  const [comentario, setComentario] = useState('');
  const [errores, setErrores] = useState({});
  const [estado, setEstado] = useState('edicion');

  const yaOfrecidos = est.servicios ?? [];
  const opcionesServicio =
    tipo === 'servicio_nuevo' ? SERVICIOS.filter((s) => !yaOfrecidos.includes(s)) : yaOfrecidos;

  /** Devuelve los datos propuestos o, si falta algo, los errores por campo. */
  function prepararDatos() {
    switch (tipo) {
      case 'horario_cambiado': {
        if (es24h) return { datos: { es24h: true } };
        const { horario, errores: dias } = textosAHorario(textos);
        if (dias.length) return { errores: { dias } };
        if (!horario) return { errores: { horario: 'Indica el horario de al menos un día.' } };
        return { datos: { horario, es24h: false } };
      }
      case 'numero_incorrecto': {
        const lista = separarTelefonos(telefonos);
        if (!lista.length) return { errores: { telefonos: 'Escribe el teléfono correcto.' } };
        return { datos: { telefonos: lista } };
      }
      case 'servicio_nuevo':
      case 'servicio_inexistente':
        if (!servicio) return { errores: { servicio: 'Elige un servicio.' } };
        return { datos: { servicio } };
      case 'disponibilidad_medicamento':
        if (medicamento.trim().length < 2) {
          return { errores: { medicamento: 'Escribe el nombre del medicamento.' } };
        }
        return { datos: { medicamento: medicamento.trim(), disponible } };
      default:
        return { datos: {} };
    }
  }

  async function enviar(evento) {
    evento.preventDefault();
    const { datos, errores: faltas } = prepararDatos();
    setErrores(faltas ?? {});
    if (faltas) return;
    setEstado('enviando');
    try {
      await pedir('/reportes', {
        metodo: 'POST',
        cuerpo: {
          establecimientoId: est.id,
          tipo,
          datos,
          ...(comentario.trim() ? { comentario: comentario.trim() } : {}),
        },
      });
      setEstado('enviado');
    } catch (error) {
      setErrores({
        general:
          error.status === 429
            ? 'Enviaste muchos reportes seguidos. Inténtalo más tarde.'
            : `No se pudo enviar el reporte. ${error.message}`,
      });
      setEstado('edicion');
    }
  }

  if (estado === 'enviado') {
    return (
      <p className="aviso-exito" role="status">
        Gracias. Tu reporte quedó pendiente de revisión por un moderador.
      </p>
    );
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <div className="campo">
        <label htmlFor="reporte-tipo">¿Qué cambió?</label>
        <select
          id="reporte-tipo"
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value);
            setServicio('');
            setErrores({});
          }}
        >
          {TIPOS_REPORTE.map((t) => (
            <option key={t} value={t}>
              {ETIQUETAS_TIPO_REPORTE[t]}
            </option>
          ))}
        </select>
      </div>

      {tipo === 'horario_cambiado' && (
        <>
          <label className="casilla">
            <input type="checkbox" checked={es24h} onChange={(e) => setEs24h(e.target.checked)} />
            Abre las 24 horas
          </label>
          {!es24h && (
            <EditorHorario
              idBase="reporte-horario"
              textos={textos}
              onCambiar={setTextos}
              errores={errores.dias}
            />
          )}
          {errores.horario && <p className="error-campo">{errores.horario}</p>}
        </>
      )}

      {tipo === 'numero_incorrecto' && (
        <div className="campo">
          <label htmlFor="reporte-telefonos">Teléfonos correctos (separados por comas)</label>
          <input
            id="reporte-telefonos"
            type="text"
            inputMode="tel"
            value={telefonos}
            onChange={(e) => setTelefonos(e.target.value)}
          />
          {errores.telefonos && <p className="error-campo">{errores.telefonos}</p>}
        </div>
      )}

      {(tipo === 'servicio_nuevo' || tipo === 'servicio_inexistente') && (
        <div className="campo">
          <label htmlFor="reporte-servicio">
            {tipo === 'servicio_nuevo'
              ? 'Servicio que falta en la ficha'
              : 'Servicio que ya no ofrece'}
          </label>
          {opcionesServicio.length === 0 ? (
            <p className="ayuda">
              {tipo === 'servicio_nuevo'
                ? 'La ficha ya incluye todos los servicios.'
                : 'La ficha no tiene servicios registrados.'}
            </p>
          ) : (
            <select
              id="reporte-servicio"
              value={servicio}
              onChange={(e) => setServicio(e.target.value)}
            >
              <option value="">Elige un servicio</option>
              {opcionesServicio.map((s) => (
                <option key={s} value={s}>
                  {ETIQUETAS_SERVICIO[s]}
                </option>
              ))}
            </select>
          )}
          {errores.servicio && <p className="error-campo">{errores.servicio}</p>}
        </div>
      )}

      {tipo === 'disponibilidad_medicamento' && (
        <>
          <div className="campo">
            <label htmlFor="reporte-medicamento">Medicamento</label>
            <input
              id="reporte-medicamento"
              type="text"
              maxLength={80}
              value={medicamento}
              onChange={(e) => setMedicamento(e.target.value)}
            />
            {errores.medicamento && <p className="error-campo">{errores.medicamento}</p>}
          </div>
          <label className="casilla">
            <input
              type="checkbox"
              checked={disponible}
              onChange={(e) => setDisponible(e.target.checked)}
            />
            Está disponible
          </label>
        </>
      )}

      <div className="campo">
        <label htmlFor="reporte-comentario">Comentario (opcional)</label>
        <textarea
          id="reporte-comentario"
          rows={3}
          maxLength={500}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
        />
      </div>

      {errores.general && (
        <p className="error-campo" role="alert">
          {errores.general}
        </p>
      )}
      <button type="submit" className="boton boton-principal" disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : 'Enviar reporte'}
      </button>
    </form>
  );
}
