import { normalizarTexto, palabras, Trie } from '@tachira/shared';
import * as repo from '../repositories/reportes.js';

/**
 * Búsqueda por medicamento (F1.7, opcional): qué establecimientos lo tienen según el último
 * reporte de disponibilidad aprobado por un moderador. Cada palabra del nombre se indexa en un
 * Trie para buscar por prefijo sin importar tildes ni mayúsculas.
 *
 * @param {string} consulta al menos dos caracteres
 * @param {number} [limite]
 */
export async function buscarMedicamento(consulta, limite = 50) {
  // Llegan del más reciente al más antiguo: de cada establecimiento y medicamento queda el
  // primero. «Losartán» y «losartan» son el mismo medicamento.
  const vistos = new Set();
  const registros = (await repo.disponibilidadAprobada()).filter((registro) => {
    const clave = `${registro.establecimientoId}|${palabras(registro.medicamento).join(' ')}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
  const indice = new Trie();
  for (const registro of registros) {
    for (const palabra of palabras(registro.medicamento)) indice.insertar(palabra, registro);
  }
  // Con varias palabras, todas deben coincidir con el nombre.
  const terminos = palabras(consulta);
  // Una consulta sin letras ni números («--») no busca nada.
  if (terminos.length === 0) return { consulta: '', total: 0, datos: [] };
  const [primero, ...resto] = terminos;
  const datos = indice
    .buscarPorPrefijo(primero)
    .filter((registro) => {
      const nombre = palabras(registro.medicamento);
      return resto.every((t) => nombre.some((p) => p.startsWith(t)));
    })
    // Primero donde sí hay, y dentro de eso lo confirmado más recientemente.
    .sort((a, b) => Number(b.disponible) - Number(a.disponible) || b.fecha - a.fecha)
    .slice(0, limite);
  return { consulta: normalizarTexto(consulta), total: datos.length, datos };
}
