import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatearFechaHora } from '../lib/cambios.js';
import { pedir } from '../services/api.js';

/**
 * Búsqueda por medicamento (F1.7): dónde lo hay según los reportes de disponibilidad que
 * aprobó un moderador. Necesita conexión.
 */
export function Medicamentos() {
  const [texto, setTexto] = useState('');
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const [buscando, setBuscando] = useState(false);

  async function buscar(evento) {
    evento.preventDefault();
    const consulta = texto.trim();
    if (consulta.length < 2) {
      // Los resultados de la búsqueda anterior no corresponden a esta consulta.
      setResultado(null);
      setError('Escribe al menos dos letras.');
      return;
    }
    setBuscando(true);
    setError(null);
    try {
      setResultado(await pedir(`/medicamentos?q=${encodeURIComponent(consulta)}`));
    } catch (fallo) {
      setResultado(null);
      setError(`No se pudo buscar. ${fallo.message}`);
    } finally {
      setBuscando(false);
    }
  }

  return (
    <main className="panel-gestion">
      <h1>Buscar un medicamento</h1>
      <p className="secundario">
        Los resultados vienen de reportes de la comunidad revisados por un moderador. La
        disponibilidad cambia rápido: llama antes de ir.
      </p>
      <form className="barra-gestion" role="search" onSubmit={buscar}>
        <label className="buscador">
          <span className="solo-lectores">Nombre del medicamento</span>
          <input
            type="search"
            placeholder="Nombre del medicamento"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>
        <button type="submit" className="boton boton-principal" disabled={buscando}>
          Buscar
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {resultado && (
        <>
          <p className="conteo" role="status">
            {resultado.total === 0
              ? 'No hay reportes de ese medicamento. Puedes reportar su disponibilidad desde la ficha de un establecimiento.'
              : resultado.total === 1
                ? '1 reporte'
                : `${resultado.total} reportes`}
          </p>
          <ul className="lista">
            {resultado.datos.map((dato) => (
              <li
                key={`${dato.establecimientoId}-${dato.medicamento}`}
                className="tarjeta tarjeta-reporte"
              >
                <p className="tarjeta-tipo">{dato.medicamento}</p>
                <h2 className="tarjeta-nombre">
                  <Link to={`/establecimientos/${dato.establecimientoId}`}>
                    {dato.establecimientoNombre}
                  </Link>
                </h2>
                <p>
                  <strong>{dato.disponible ? 'Disponible' : 'No disponible'}</strong> según un
                  reporte del {formatearFechaHora(dato.fecha)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
