import { Router } from 'express';
import { limitador, LIMITES } from '../middlewares/limites.js';
import { rutasAuth } from './auth.js';
import { rutasEstablecimientos } from './establecimientos.js';
import { rutasMedicamentos } from './medicamentos.js';
import { rutasReportes } from './reportes.js';
import { rutasUsuarios } from './usuarios.js';

/**
 * Rutas de `/api/v1`.
 * @param {Partial<typeof LIMITES>} [limites] permite ajustar el rate limiting (p. ej. en pruebas)
 */
export function crearRutas(limites = {}) {
  const config = { ...LIMITES, ...limites };
  const limitadores = {
    login: limitador({
      ...config.login,
      mensaje: 'Demasiados intentos. Vuelve a intentarlo en unos minutos.',
    }),
    registro: limitador({
      ...config.registro,
      mensaje: 'Demasiadas solicitudes de registro. Vuelve a intentarlo más tarde.',
    }),
    reportes: limitador({
      ...config.reportes,
      mensaje: 'Enviaste demasiados reportes. Vuelve a intentarlo más tarde.',
    }),
  };

  const rutas = Router();
  rutas.get('/salud', (_req, res) => {
    res.json({ estado: 'ok', servicio: 'tachira-emergency-api' });
  });
  rutas.use('/auth', rutasAuth(limitadores));
  rutas.use('/establecimientos', rutasEstablecimientos());
  rutas.use('/medicamentos', rutasMedicamentos());
  rutas.use('/reportes', rutasReportes(limitadores));
  rutas.use('/usuarios', rutasUsuarios());
  return rutas;
}
