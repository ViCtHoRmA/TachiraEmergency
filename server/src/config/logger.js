import pino from 'pino';
import { env } from './env.js';

/**
 * Logger de la aplicación.
 * Privacidad (F1.8): la ubicación del usuario nunca debe quedar registrada. Por eso
 * solo se registran el método y la ruta sin la cadena de consulta, y no se registran
 * los cuerpos de las peticiones ni las cabeceras.
 */
export const serializadores = {
  req: (req) => ({ id: req.id, method: req.method, ruta: String(req.url ?? '').split('?')[0] }),
  res: (res) => ({ statusCode: res.statusCode }),
};

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  serializers: serializadores,
});
