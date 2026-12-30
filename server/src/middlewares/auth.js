import { noAutenticado, prohibido } from '../errores.js';
import { verificarAccessToken } from '../services/tokens.js';

/**
 * Exige un access token válido (`Authorization: Bearer …`) y deja en `req.usuario`
 * `{ id, rol, establecimientoId }`.
 */
export function autenticar(req, _res, next) {
  const [esquema, token] = (req.get('authorization') ?? '').split(' ');
  if (esquema !== 'Bearer' || !token) throw noAutenticado();
  req.usuario = verificarAccessToken(token);
  next();
}

/**
 * Exige que el usuario autenticado tenga uno de los roles indicados.
 * @param {...string} roles
 */
export function autorizar(...roles) {
  return (req, _res, next) => {
    if (!req.usuario) throw noAutenticado();
    if (!roles.includes(req.usuario.rol)) throw prohibido();
    next();
  };
}
