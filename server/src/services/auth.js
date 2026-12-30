import bcrypt from 'bcryptjs';
import { conflicto, ErrorHttp, noAutenticado, noEncontrado } from '../errores.js';
import * as establecimientos from '../repositories/establecimientos.js';
import * as usuarios from '../repositories/usuarios.js';
import { emitirTokens, verificarRefreshToken } from './tokens.js';

const RONDAS = process.env.NODE_ENV === 'test' ? 4 : 12;
// Hash de relleno: iguala el tiempo de respuesta cuando el email no existe.
const HASH_DE_RELLENO = bcrypt.hashSync('relleno', RONDAS);

export const hashear = (password) => bcrypt.hash(password, RONDAS);

async function exigirEstablecimiento(id) {
  if (id == null) return;
  const est = await establecimientos.obtenerPorId(id);
  if (!est?.activo) {
    throw new ErrorHttp(400, 'VALIDACION', 'El establecimiento indicado no existe');
  }
}

/** Inicia sesión. El mensaje es el mismo si falla el email o la contraseña. */
export async function iniciarSesion({ email, password }) {
  const credenciales = await usuarios.credencialesPorEmail(email);
  const coincide = await bcrypt.compare(password, credenciales?.passwordHash ?? HASH_DE_RELLENO);
  if (!credenciales || !coincide) throw noAutenticado('Email o contraseña incorrectos');
  if (!credenciales.usuario.activo) {
    throw new ErrorHttp(
      403,
      'CUENTA_INACTIVA',
      'La cuenta todavía no fue aprobada o está desactivada',
    );
  }
  return { usuario: credenciales.usuario, ...emitirTokens(credenciales.usuario) };
}

/** Cambia un refresh token válido por un par nuevo, si la cuenta sigue activa. */
export async function refrescar(refreshToken) {
  const usuario = await usuarios.obtenerPorId(verificarRefreshToken(refreshToken));
  if (!usuario?.activo) throw noAutenticado('La sesión ya no es válida');
  return { usuario, ...emitirTokens(usuario) };
}

export async function perfil(id) {
  const usuario = await usuarios.obtenerPorId(id);
  if (!usuario?.activo) throw noAutenticado('La sesión ya no es válida');
  return usuario;
}

/**
 * Registro público (F1.16): crea una cuenta de institución inactiva, vinculada a un
 * establecimiento, que un administrador debe aprobar antes de que pueda iniciar sesión.
 */
export async function registrar({ email, password, establecimientoId }) {
  return crearUsuario(
    { email, password, rol: 'institucion', establecimientoId },
    { activo: false },
  );
}

/** Alta de un usuario (por registro o por un administrador). */
export async function crearUsuario(
  { email, password, rol, establecimientoId },
  { activo = true } = {},
) {
  await exigirEstablecimiento(establecimientoId);
  const usuario = await usuarios.crear({
    email,
    passwordHash: await hashear(password),
    rol,
    establecimientoId: rol === 'institucion' ? establecimientoId : null,
    activo,
  });
  if (!usuario) throw conflicto('Ya existe una cuenta con ese email');
  return usuario;
}

export const listarUsuarios = () => usuarios.listar();

/** Edición de un usuario por un administrador (aprobar, desactivar, cambiar rol…). */
export async function editarUsuario(id, { password, ...cambios }, actorId) {
  const actual = await usuarios.obtenerPorId(id);
  if (!actual) throw noEncontrado('Usuario');
  if (id === actorId && (cambios.activo === false || (cambios.rol && cambios.rol !== 'admin'))) {
    throw conflicto('No puedes desactivar tu propia cuenta ni quitarte el rol de administrador');
  }
  const rol = cambios.rol ?? actual.rol;
  const establecimientoId =
    cambios.establecimientoId === undefined ? actual.establecimientoId : cambios.establecimientoId;
  if (rol === 'institucion' && establecimientoId == null) {
    throw new ErrorHttp(
      400,
      'VALIDACION',
      'Una cuenta de institución debe estar vinculada a un establecimiento',
    );
  }
  if (cambios.establecimientoId != null) await exigirEstablecimiento(cambios.establecimientoId);
  // El vínculo solo se toca si cambia el rol o el establecimiento (no al cambiar la contraseña).
  const tocaVinculo = cambios.rol !== undefined || cambios.establecimientoId !== undefined;
  return usuarios.actualizar(id, {
    ...cambios,
    ...(tocaVinculo ? { establecimientoId: rol === 'institucion' ? establecimientoId : null } : {}),
    ...(password ? { passwordHash: await hashear(password) } : {}),
  });
}
