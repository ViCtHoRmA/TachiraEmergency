import { logger } from '../config/logger.js';

/** Responde 404 para cualquier ruta no definida. */
export function noEncontrado(_req, res) {
  res.status(404).json({ error: { codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado' } });
}

/** Manejador central de errores: nunca expone detalles internos al cliente. */
export function manejadorErrores(err, _req, res, _next) {
  // Errores de body-parser (JSON mal formado, cuerpo demasiado grande).
  const estado = err.status ?? err.statusCode ?? 500;
  if (estado >= 500) logger.error({ err }, 'Error no controlado');
  const codigo = err.codigo ?? (estado >= 500 ? 'ERROR_INTERNO' : 'PETICION_INVALIDA');
  res.status(estado).json({
    error: {
      codigo,
      mensaje: estado >= 500 ? 'Error interno del servidor' : err.message,
      ...(err.detalles && estado < 500 ? { detalles: err.detalles } : {}),
    },
  });
}
