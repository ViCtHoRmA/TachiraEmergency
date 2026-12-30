/**
 * Normaliza un texto para comparar sin distinguir tildes, mayúsculas ni signos:
 * «Clínica  San José» → «clinica san jose». Los caracteres de compatibilidad se igualan a
 * los normales («B₁₂» → «b12»).
 * @param {unknown} texto
 * @returns {string}
 */
export function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFKD')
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
