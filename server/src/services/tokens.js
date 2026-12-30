import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { noAutenticado } from '../errores.js';

const ALGORITMO = 'HS256';
/** Así empiezan los secretos de `.env.example`, que son públicos. */
const PREFIJO_DE_EJEMPLO = 'cambia_este_secreto';

/** Lanza si faltan los secretos de JWT (se llama al crear la aplicación). */
export function exigirSecretos() {
  if (!env.JWT_SECRET || !env.JWT_REFRESH_SECRET) {
    throw new Error('Faltan JWT_SECRET y JWT_REFRESH_SECRET (mínimo 32 caracteres) en el .env');
  }
  const secretos = [env.JWT_SECRET, env.JWT_REFRESH_SECRET];
  const deEjemplo = secretos.some((s) => s.startsWith(PREFIJO_DE_EJEMPLO));
  if (env.NODE_ENV === 'production' && (deEjemplo || secretos[0] === secretos[1])) {
    throw new Error(
      'En producción, JWT_SECRET y JWT_REFRESH_SECRET deben ser distintos y no los de .env.example',
    );
  }
}

/**
 * Emite el par de tokens de un usuario. El access token lleva el rol y dura poco; el
 * refresh token solo identifica al usuario y se firma con otro secreto.
 * @param {{ id: number, rol: string, establecimientoId: number | null }} usuario
 */
export function emitirTokens(usuario) {
  const accessToken = jwt.sign(
    { rol: usuario.rol, est: usuario.establecimientoId ?? null },
    env.JWT_SECRET,
    { subject: String(usuario.id), expiresIn: env.JWT_ACCESS_TTL, algorithm: ALGORITMO },
  );
  const refreshToken = jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: String(usuario.id),
    expiresIn: env.JWT_REFRESH_TTL,
    algorithm: ALGORITMO,
  });
  return { accessToken, refreshToken };
}

function verificar(token, secreto) {
  try {
    return jwt.verify(token, secreto, { algorithms: [ALGORITMO] });
  } catch {
    throw noAutenticado('El token no es válido o ha expirado');
  }
}

/** @returns {{ id: number, rol: string, establecimientoId: number | null }} */
export function verificarAccessToken(token) {
  const datos = verificar(token, env.JWT_SECRET);
  return { id: Number(datos.sub), rol: datos.rol, establecimientoId: datos.est ?? null };
}

/** @returns {number} id del usuario */
export function verificarRefreshToken(token) {
  return Number(verificar(token, env.JWT_REFRESH_SECRET).sub);
}
