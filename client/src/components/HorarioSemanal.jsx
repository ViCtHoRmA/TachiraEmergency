import { DIAS_SEMANA, ETIQUETAS_DIA, momentoLocal, tieneHorario } from '@tachira/shared';

// La semana se muestra de lunes a domingo.
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

/**
 * Tramos del día: los que vienen de la noche anterior y los propios. Un cierre a las 00:00
 * termina con el día, así que no deja nada para el siguiente.
 */
function tramosDelDia(horario, indice) {
  const anterior = horario[DIAS_SEMANA[(indice + 6) % 7]] ?? [];
  const propios = horario[DIAS_SEMANA[indice]] ?? [];
  return [
    ...anterior
      .filter((i) => i.cierra < i.abre && i.cierra !== '00:00')
      .map((i) => `hasta las ${i.cierra}`),
    ...propios.map((i) => {
      if (i.abre === i.cierra) return 'Todo el día';
      return `${i.abre} a ${i.cierra}${i.cierra < i.abre && i.cierra !== '00:00' ? ' del día siguiente' : ''}`;
    }),
  ];
}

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
          const tramos = tramosDelDia(est.horario, indice);
          return (
            <tr key={dia} className={indice === hoy ? 'horario-hoy' : undefined}>
              <th scope="row">
                {ETIQUETAS_DIA[dia]}
                {indice === hoy && <span className="solo-lectores"> (hoy)</span>}
              </th>
              <td>{tramos.length === 0 ? 'Cerrado' : tramos.join(' y ')}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
