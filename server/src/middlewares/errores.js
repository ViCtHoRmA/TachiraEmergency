import { logger } from '../config/logger.js';

/** Responde 404 para cualquier ruta no definida. */
export function noEncontrado(_req, res) {
  res.status(404).json({ error: { codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado' } });
}

/** Manejador central de errores: nunca expone detalles internos al cliente. */
export function manejadorErrores(err, _req, res, _next) {
  const estado = err.status ?? 500;
  if (estado >= 500) logger.error({ err }, 'Error no controlado');
  res.status(estado).json({
    error: {
      codigo: err.codigo ?? 'ERROR_INTERNO',
      mensaje: estado >= 500 ? 'Error interno del servidor' : err.message,
    },
  });
}
