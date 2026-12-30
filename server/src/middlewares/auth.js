import { noAutenticado, prohibido } from '../errores.js';
import * as usuarios from '../repositories/usuarios.js';
import { verificarAccessToken } from '../services/tokens.js';

/**
 * Carga el usuario del token desde la base de datos: el rol y el estado de la cuenta son
 * los actuales, así que desactivar o degradar una cuenta surte efecto de inmediato.
 */
async function usuarioDe(req) {
  const [esquema, token] = (req.get('authorization') ?? '').split(' ');
  if (esquema !== 'Bearer' || !token) throw noAutenticado();
  const usuario = await usuarios.obtenerPorId(verificarAccessToken(token).id);
  if (!usuario?.activo) throw noAutenticado('La sesión ya no es válida');
  return { id: usuario.id, rol: usuario.rol, establecimientoId: usuario.establecimientoId };
}

/**
 * Exige un access token válido (`Authorization: Bearer …`) de una cuenta activa y deja en
 * `req.usuario` `{ id, rol, establecimientoId }`.
 */
export async function autenticar(req, _res, next) {
  req.usuario = await usuarioDe(req);
  next();
}

/** Como `autenticar`, pero deja pasar las peticiones sin cabecera `Authorization`. */
export async function autenticarOpcional(req, _res, next) {
  if (req.get('authorization')) req.usuario = await usuarioDe(req);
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
