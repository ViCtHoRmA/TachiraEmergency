/** URL base de la API. Por defecto usa el proxy de Vite (mismo origen). */
const BASE = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/$/, '');

/** Error de la API con el código y el mensaje que devuelve el servidor. */
export class ErrorApi extends Error {
  constructor(status, codigo, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

/**
 * Hace una petición a la API y devuelve el JSON de la respuesta.
 * @param {string} ruta ruta relativa a `/api/v1`, p. ej. `/establecimientos`
 * @param {{ metodo?: string, cuerpo?: unknown, token?: string, signal?: AbortSignal }} [opciones]
 */
export async function pedir(ruta, { metodo = 'GET', cuerpo, token, signal } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      signal,
      headers: {
        ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch (causa) {
    if (causa?.name === 'AbortError') throw causa;
    throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor');
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const error = datos?.error ?? {};
    throw new ErrorApi(
      respuesta.status,
      error.codigo ?? 'ERROR',
      error.mensaje ?? 'Ocurrió un error inesperado',
      error.detalles,
    );
  }
  return datos;
}

/**
 * Descarga todas las páginas de un listado de establecimientos.
 * @param {typeof pedir} pedirCon función de petición (con o sin sesión)
 * @param {{ consulta?: string, signal?: AbortSignal }} [opciones] `consulta` sin el «?» inicial
 */
export async function descargarEstablecimientos(pedirCon, { consulta = '', signal } = {}) {
  const todos = [];
  for (;;) {
    const parametros = [consulta, todos.length ? `desplazamiento=${todos.length}` : '']
      .filter(Boolean)
      .join('&');
    const ruta = parametros ? `/establecimientos?${parametros}` : '/establecimientos';
    const { datos, total } = await pedirCon(ruta, { signal });
    todos.push(...datos);
    if (datos.length === 0 || todos.length >= total) return todos;
  }
}

/** Descarga el directorio público completo. La ubicación del usuario nunca se envía. */
export const obtenerEstablecimientos = (signal) => descargarEstablecimientos(pedir, { signal });
