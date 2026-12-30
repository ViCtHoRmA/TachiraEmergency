import { ErrorHttp } from '../errores.js';

/**
 * Valida una parte de la petición con un esquema de zod y deja el resultado en
 * `req.datos[parte]`. Responde 400 con el detalle de cada campo inválido.
 *
 * @param {Partial<Record<'body' | 'query' | 'params', import('zod').ZodType>>} esquemas
 */
export function validar(esquemas) {
  return (req, _res, next) => {
    req.datos ??= {};
    for (const [parte, esquema] of Object.entries(esquemas)) {
      const resultado = esquema.safeParse(req[parte] ?? {});
      if (!resultado.success) {
        const detalles = resultado.error.issues.map((i) => ({
          campo: i.path.join('.'),
          mensaje: i.message,
        }));
        throw new ErrorHttp(400, 'VALIDACION', 'Los datos enviados no son válidos', detalles);
      }
      req.datos[parte] = resultado.data;
    }
    next();
  };
}
