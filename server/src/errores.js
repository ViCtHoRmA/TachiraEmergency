/** Error con código HTTP que el manejador central convierte en una respuesta JSON. */
export class ErrorHttp extends Error {
  /**
   * @param {number} status
   * @param {string} codigo identificador estable para el cliente (p. ej. `NO_ENCONTRADO`)
   * @param {string} mensaje
   * @param {unknown} [detalles]
   */
  constructor(status, codigo, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

export const noEncontrado = (que = 'Recurso') =>
  new ErrorHttp(404, 'NO_ENCONTRADO', `${que} no encontrado`);
export const noAutenticado = (mensaje = 'Debes iniciar sesión') =>
  new ErrorHttp(401, 'NO_AUTENTICADO', mensaje);
export const prohibido = (mensaje = 'No tienes permiso para esta acción') =>
  new ErrorHttp(403, 'PROHIBIDO', mensaje);
export const conflicto = (mensaje) => new ErrorHttp(409, 'CONFLICTO', mensaje);
