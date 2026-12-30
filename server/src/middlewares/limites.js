import { rateLimit } from 'express-rate-limit';

/**
 * Crea un limitador por IP que responde 429 con el formato de error de la API.
 * @param {{ ventanaMs: number, maximo: number, mensaje: string }} opciones
 */
export function limitador({ ventanaMs, maximo, mensaje }) {
  return rateLimit({
    windowMs: ventanaMs,
    limit: maximo,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { codigo: 'DEMASIADAS_PETICIONES', mensaje } });
    },
  });
}

/** Límites por defecto; `crearApp` permite cambiarlos (por ejemplo, en las pruebas). */
export const LIMITES = Object.freeze({
  login: { ventanaMs: 15 * 60 * 1000, maximo: 10 },
  registro: { ventanaMs: 60 * 60 * 1000, maximo: 5 },
  reportes: { ventanaMs: 60 * 60 * 1000, maximo: 10 },
});
