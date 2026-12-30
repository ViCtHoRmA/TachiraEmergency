/**
 * Normaliza un texto para comparar sin distinguir tildes, mayúsculas ni signos:
 * «Clínica  San José» → «clinica san jose». Los subíndices y superíndices numéricos se
 * conservan como dígitos («B₁₂» → «b12»); el resto de signos («Nº», «N°») son separadores.
 * @param {unknown} texto
 * @returns {string}
 */
export function normalizarTexto(texto) {
  return String(texto ?? '')
    .replace(/[\u2070-\u2079\u2080-\u2089\u00b9\u00b2\u00b3]/g, (c) => c.normalize('NFKD'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Divide un texto en palabras normalizadas.
 * @param {unknown} texto
 * @returns {string[]}
 */
export function palabras(texto) {
  const normalizado = normalizarTexto(texto);
  return normalizado ? normalizado.split(' ') : [];
}
