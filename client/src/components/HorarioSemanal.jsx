import { DIAS_SEMANA, ETIQUETAS_DIA, momentoLocal, tieneHorario } from '@tachira/shared';

// La semana se muestra de lunes a domingo.
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

/**
 * Horario semanal de un establecimiento (F1.9), con el día de hoy resaltado.
 * @param {{ est: object, ahora: Date }} props
 */
export function HorarioSemanal({ est, ahora }) {
  if (est.es24h) return <p>Abierto las 24 horas, todos los días.</p>;
  if (!tieneHorario(est.horario)) return <p>No hay información del horario.</p>;
  const hoy = momentoLocal(ahora).dia;
  return (
    <table className="horario">
      <tbody>
        {ORDEN.map((indice) => {
          const dia = DIAS_SEMANA[indice];
          const intervalos = est.horario[dia] ?? [];
          return (
            <tr key={dia} className={indice === hoy ? 'horario-hoy' : undefined}>
              <th scope="row">
                {ETIQUETAS_DIA[dia]}
                {indice === hoy && <span className="solo-lectores"> (hoy)</span>}
              </th>
              <td>
                {intervalos.length === 0
                  ? 'Cerrado'
                  : intervalos.map((i) => `${i.abre} a ${i.cierra}`).join(' y ')}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
