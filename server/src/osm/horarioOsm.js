import { DIAS_SEMANA } from '@tachira/shared';

const DIAS_OSM = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const PATRON_INTERVALO = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/;
const PATRON_DIAS =
  /^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))*)\s*:?\s*(.*)$/;

const dosDigitos = (n) => String(n).padStart(2, '0');

/** Convierte «Mo-Fr,Su» en la lista de índices de día (0 = domingo); `null` si no se entiende. */
function interpretarDias(selector) {
  const dias = new Set();
  for (const parte of selector.split(',')) {
    const [desde, hasta, sobra] = parte.split('-').map((d) => DIAS_OSM.indexOf(d.trim()));
    if (desde === -1 || hasta === -1 || sobra !== undefined) return null;
    if (hasta === undefined) {
      dias.add(desde);
      continue;
    }
    // El rango puede dar la vuelta a la semana (Sa-Mo).
    for (let d = desde; ; d = (d + 1) % 7) {
      dias.add(d);
      if (d === hasta) break;
    }
  }
  return [...dias];
}

/** Convierte «08:00-12:00,14:00-18:00» en intervalos; `null` si no se entiende. */
function interpretarIntervalos(texto) {
  const intervalos = [];
  for (const parte of texto.split(',')) {
    const m = PATRON_INTERVALO.exec(parte.trim());
    if (!m) return null;
    const [h1, m1, h2, m2] = m.slice(1).map(Number);
    if (h1 > 23 || h2 > 24 || m1 > 59 || m2 > 59 || (h2 === 24 && m2 !== 0)) return null;
    intervalos.push({
      abre: `${dosDigitos(h1)}:${dosDigitos(m1)}`,
      cierra: `${dosDigitos(h2 % 24)}:${dosDigitos(m2)}`,
    });
  }
  return intervalos;
}

const cruzaMedianoche = ({ abre, cierra }) => cierra !== '00:00' && cierra <= abre;

const esTodoElDia = (intervalos) =>
  intervalos?.length === 1 && intervalos[0].abre === '00:00' && intervalos[0].cierra === '00:00';

/**
 * Interpreta los casos habituales de la etiqueta `opening_hours` de OpenStreetMap:
 * `24/7`, `Mo-Fr 08:00-18:00; Sa 08:00-12:00`, `Mo,We 08:00-12:00,14:00-18:00`,
 * `08:00-20:00` (todos los días), `Su off` y `PH off` (los feriados se ignoran).
 *
 * Cualquier expresión que no se entienda por completo devuelve `null`: es preferible
 * mostrar «Sin datos de horario» que un horario mal interpretado.
 *
 * @param {string | undefined | null} texto
 * @returns {{ es24h: boolean, horario: import('@tachira/shared').Horario | null } | null}
 */
export function interpretarHorarioOsm(texto) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return null;
  if (/^24\/7$/.test(limpio)) return { es24h: true, horario: null };

  /** @type {(object[] | undefined)[]} */
  const porDia = Array(7).fill(undefined);
  /** Número de la regla que fijó cada día. */
  const reglaDelDia = Array(7).fill(-1);
  let numero = 0;

  for (const regla of limpio
    .split(';')
    .map((r) => r.trim())
    .filter(Boolean)) {
    // Las reglas de feriados no se pueden representar: se ignoran si solo cierran.
    if (/^(PH|SH)\b/.test(regla)) {
      if (/^(PH|SH)\s+(off|closed)$/.test(regla)) continue;
      return null;
    }

    const conDias = PATRON_DIAS.exec(regla);
    const dias = conDias ? interpretarDias(conDias[1].replace(/\s+/g, '')) : [0, 1, 2, 3, 4, 5, 6];
    const resto = (conDias ? conDias[2] : regla).trim();
    if (!dias) return null;

    const intervalos = /^(off|closed)$/.test(resto) ? [] : interpretarIntervalos(resto);
    if (!intervalos) return null;
    // Como en OSM, una regla posterior reemplaza a las anteriores para los mismos días.
    for (const d of dias) {
      porDia[d] = intervalos;
      reglaDelDia[d] = numero;
    }
    numero += 1;
  }

  // En OSM, una regla posterior también anula la madrugada que viene de la noche anterior.
  // El horario estructurado no puede expresarlo, así que el caso se descarta.
  for (let d = 0; d < 7; d += 1) {
    const siguiente = (d + 1) % 7;
    if (porDia[d]?.some(cruzaMedianoche) && reglaDelDia[siguiente] > reglaDelDia[d]) return null;
  }

  if (porDia.every((i) => i === undefined || i.length === 0)) return null;
  if (porDia.every(esTodoElDia)) return { es24h: true, horario: null };

  const horario = {};
  porDia.forEach((intervalos, d) => {
    if (intervalos?.length) horario[DIAS_SEMANA[d]] = intervalos;
  });
  return { es24h: false, horario };
}
