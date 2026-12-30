import {
  ETIQUETAS_SERVICIO,
  ETIQUETAS_TIPO,
  hayFiltros,
  SERVICIOS,
  TIPOS_ESTABLECIMIENTO,
} from '@tachira/shared';
import { estiloDeTipo } from '../lib/tipos.js';

const alternar = (lista, valor) =>
  lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];

function Opcion({ activa, onCambiar, children, color }) {
  return (
    <button
      type="button"
      className="opcion"
      aria-pressed={activa}
      onClick={onCambiar}
      style={color ? { '--color-opcion': color } : undefined}
    >
      {children}
    </button>
  );
}

/**
 * Búsqueda por nombre y filtros combinables (F1.3 a F1.6).
 * @param {{ filtros: import('@tachira/shared').Filtros, onCambiar: (cambios: object) => void }} props
 */
export function Filtros({ filtros, onCambiar }) {
  return (
    <form className="filtros" role="search" onSubmit={(e) => e.preventDefault()}>
      <label className="buscador">
        <span className="solo-lectores">Buscar por nombre</span>
        <input
          type="search"
          placeholder="Buscar por nombre"
          value={filtros.q}
          onChange={(e) => onCambiar({ q: e.target.value })}
        />
      </label>

      <div className="grupo-opciones" role="group" aria-label="Disponibilidad">
        <Opcion activa={filtros.abierto} onCambiar={() => onCambiar({ abierto: !filtros.abierto })}>
          Abierto ahora
        </Opcion>
        <Opcion activa={filtros.es24h} onCambiar={() => onCambiar({ es24h: !filtros.es24h })}>
          24 horas
        </Opcion>
      </div>

      <div className="grupo-opciones" role="group" aria-label="Tipo de establecimiento">
        {TIPOS_ESTABLECIMIENTO.map((tipo) => (
          <Opcion
            key={tipo}
            color={estiloDeTipo(tipo).color}
            activa={filtros.tipos.includes(tipo)}
            onCambiar={() => onCambiar({ tipos: alternar(filtros.tipos, tipo) })}
          >
            {ETIQUETAS_TIPO[tipo]}
          </Opcion>
        ))}
      </div>

      <div className="grupo-opciones" role="group" aria-label="Servicio">
        {SERVICIOS.map((servicio) => (
          <Opcion
            key={servicio}
            activa={filtros.servicios.includes(servicio)}
            onCambiar={() => onCambiar({ servicios: alternar(filtros.servicios, servicio) })}
          >
            {ETIQUETAS_SERVICIO[servicio]}
          </Opcion>
        ))}
      </div>

      {hayFiltros(filtros) && (
        <button
          type="button"
          className="enlace"
          onClick={() =>
            onCambiar({ tipos: [], servicios: [], abierto: false, es24h: false, q: '' })
          }
        >
          Quitar filtros
        </button>
      )}
    </form>
  );
}
