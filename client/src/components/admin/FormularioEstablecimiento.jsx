import {
  CENTRO_SAN_CRISTOBAL,
  ETIQUETAS_SERVICIO,
  ETIQUETAS_TIPO,
  horarioATextos,
  NIVELES_CONFIANZA,
  SERVICIOS,
  textosAHorario,
  TIPOS_ESTABLECIMIENTO,
} from '@tachira/shared';
import { useState } from 'react';
import { EditorHorario } from '../EditorHorario.jsx';

const ETIQUETAS_CONFIANZA = { baja: 'Baja', media: 'Media', alta: 'Alta' };

const separar = (texto) =>
  texto
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);

/**
 * Alta o edición de un establecimiento (F1.26).
 * @param {{ est?: object, onGuardar: (datos: object) => Promise<void>, onCancelar: () => void }} props
 */
export function FormularioEstablecimiento({ est, onGuardar, onCancelar }) {
  const [campos, setCampos] = useState({
    nombre: est?.nombre ?? '',
    tipo: est?.tipo ?? TIPOS_ESTABLECIMIENTO[0],
    direccion: est?.direccion ?? '',
    lat: String(est?.lat ?? CENTRO_SAN_CRISTOBAL.lat),
    lng: String(est?.lng ?? CENTRO_SAN_CRISTOBAL.lng),
    telefonos: (est?.telefonos ?? []).join(', '),
    servicios: est?.servicios ?? [],
    es24h: est?.es24h ?? false,
    nivelConfianza: est?.nivelConfianza ?? 'media',
  });
  const [textos, setTextos] = useState(() => horarioATextos(est?.horario));
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const cambiar = (campo) => (e) => setCampos((c) => ({ ...c, [campo]: e.target.value }));

  async function enviar(evento) {
    evento.preventDefault();
    const { horario, errores: dias } = textosAHorario(textos);
    const lat = Number(campos.lat);
    const lng = Number(campos.lng);
    const faltas = {};
    if (campos.nombre.trim().length < 2) faltas.nombre = 'Escribe el nombre.';
    if (campos.lat.trim() === '' || !(Math.abs(lat) <= 90)) faltas.lat = 'Latitud inválida.';
    if (campos.lng.trim() === '' || !(Math.abs(lng) <= 180)) faltas.lng = 'Longitud inválida.';
    // Con 24 horas el horario no se muestra: sus errores no deben impedir guardar.
    if (dias.length && !campos.es24h) faltas.dias = dias;
    setErrores(faltas);
    if (Object.keys(faltas).length) return;

    const datos = {
      nombre: campos.nombre.trim(),
      tipo: campos.tipo,
      direccion: campos.direccion.trim() || null,
      lat,
      lng,
      telefonos: separar(campos.telefonos),
      servicios: campos.servicios,
      es24h: campos.es24h,
      // Un horario oculto con errores no se guarda a medias: se conserva el que había.
      horario: campos.es24h && dias.length ? (est?.horario ?? null) : horario,
      nivelConfianza: campos.nivelConfianza,
    };
    // Al editar solo se envía lo que cambió en el formulario, para no pisar correcciones
    // guardadas entretanto en los demás campos.
    const cambios = est
      ? Object.fromEntries(
          Object.entries(datos).filter(
            ([campo, valor]) => JSON.stringify(valor) !== JSON.stringify(est[campo] ?? null),
          ),
        )
      : datos;
    if ('lat' in cambios || 'lng' in cambios) Object.assign(cambios, { lat, lng });
    if (Object.keys(cambios).length === 0) {
      setErrores({ general: 'No cambiaste ningún dato.' });
      return;
    }

    setGuardando(true);
    try {
      await onGuardar(cambios);
    } catch (fallo) {
      const detalle = fallo.detalles
        ?.map?.((d) => d.mensaje)
        .filter(Boolean)
        .join(' ');
      setErrores({ general: [fallo.message, detalle].filter(Boolean).join(' ') });
      setGuardando(false);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <h2>{est ? `Editar: ${est.nombre}` : 'Nuevo establecimiento'}</h2>
      <div className="campo">
        <label htmlFor="est-nombre">Nombre</label>
        <input
          id="est-nombre"
          type="text"
          maxLength={120}
          value={campos.nombre}
          onChange={cambiar('nombre')}
        />
        {errores.nombre && <p className="error-campo">{errores.nombre}</p>}
      </div>
      <div className="campo">
        <label htmlFor="est-tipo">Tipo</label>
        <select id="est-tipo" value={campos.tipo} onChange={cambiar('tipo')}>
          {TIPOS_ESTABLECIMIENTO.map((t) => (
            <option key={t} value={t}>
              {ETIQUETAS_TIPO[t]}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="est-direccion">Dirección</label>
        <input
          id="est-direccion"
          type="text"
          maxLength={240}
          value={campos.direccion}
          onChange={cambiar('direccion')}
        />
      </div>
      <div className="campos-en-fila">
        <div className="campo">
          <label htmlFor="est-lat">Latitud</label>
          <input
            id="est-lat"
            type="text"
            inputMode="decimal"
            value={campos.lat}
            onChange={cambiar('lat')}
          />
          {errores.lat && <p className="error-campo">{errores.lat}</p>}
        </div>
        <div className="campo">
          <label htmlFor="est-lng">Longitud</label>
          <input
            id="est-lng"
            type="text"
            inputMode="decimal"
            value={campos.lng}
            onChange={cambiar('lng')}
          />
          {errores.lng && <p className="error-campo">{errores.lng}</p>}
        </div>
      </div>
      <div className="campo">
        <label htmlFor="est-telefonos">Teléfonos (separados por comas)</label>
        <input
          id="est-telefonos"
          type="text"
          inputMode="tel"
          value={campos.telefonos}
          onChange={cambiar('telefonos')}
        />
      </div>
      <fieldset>
        <legend>Servicios</legend>
        <div className="grupo-opciones">
          {SERVICIOS.map((s) => (
            <label key={s} className="casilla">
              <input
                type="checkbox"
                checked={campos.servicios.includes(s)}
                onChange={(e) =>
                  setCampos((c) => ({
                    ...c,
                    servicios: e.target.checked
                      ? [...c.servicios, s]
                      : c.servicios.filter((x) => x !== s),
                  }))
                }
              />
              {ETIQUETAS_SERVICIO[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="casilla">
        <input
          type="checkbox"
          checked={campos.es24h}
          onChange={(e) => setCampos((c) => ({ ...c, es24h: e.target.checked }))}
        />
        Abre las 24 horas
      </label>
      {!campos.es24h && (
        <EditorHorario
          idBase="est-horario"
          textos={textos}
          onCambiar={setTextos}
          errores={errores.dias}
        />
      )}
      <div className="campo">
        <label htmlFor="est-confianza">Nivel de confianza</label>
        <select
          id="est-confianza"
          value={campos.nivelConfianza}
          onChange={cambiar('nivelConfianza')}
        >
          {NIVELES_CONFIANZA.map((n) => (
            <option key={n} value={n}>
              {ETIQUETAS_CONFIANZA[n]}
            </option>
          ))}
        </select>
      </div>
      {errores.general && (
        <p className="error-campo" role="alert">
          {errores.general}
        </p>
      )}
      <div className="tarjeta-botones">
        <button type="submit" className="boton boton-principal" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" className="boton" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
