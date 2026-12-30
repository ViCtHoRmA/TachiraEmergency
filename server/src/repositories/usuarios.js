import { obtenerPool } from '../db/pool.js';

const COLUMNAS = `id, email, rol, establecimiento_id, reputacion, activo, creado_en`;

/** Convierte una fila en un usuario público (nunca incluye el hash de la contraseña). */
const aUsuario = (f) =>
  f && {
    id: f.id,
    email: f.email,
    rol: f.rol,
    establecimientoId: f.establecimiento_id,
    reputacion: f.reputacion,
    activo: f.activo,
    creadoEn: f.creado_en,
  };

/** Para el inicio de sesión: devuelve también el hash. */
export async function credencialesPorEmail(email, db = obtenerPool()) {
  const { rows } = await db.query(
    `SELECT ${COLUMNAS}, password_hash FROM usuarios WHERE lower(email) = lower($1)`,
    [email],
  );
  if (!rows[0]) return null;
  return { usuario: aUsuario(rows[0]), passwordHash: rows[0].password_hash };
}

export async function obtenerPorId(id, db = obtenerPool()) {
  const { rows } = await db.query(`SELECT ${COLUMNAS} FROM usuarios WHERE id = $1`, [id]);
  return aUsuario(rows[0]);
}

export async function listar(db = obtenerPool()) {
  const { rows } = await db.query(`SELECT ${COLUMNAS} FROM usuarios ORDER BY activo, email`);
  return rows.map(aUsuario);
}

/** Inserta un usuario; devuelve `null` si el email ya existe. */
export async function crear(
  { email, passwordHash, rol, establecimientoId, activo },
  db = obtenerPool(),
) {
  const { rows } = await db.query(
    `INSERT INTO usuarios (email, password_hash, rol, establecimiento_id, activo)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (lower(email)) DO NOTHING
     RETURNING ${COLUMNAS}`,
    [email, passwordHash, rol, establecimientoId ?? null, activo],
  );
  return aUsuario(rows[0]);
}

const EDITABLES = {
  rol: 'rol',
  establecimientoId: 'establecimiento_id',
  activo: 'activo',
  passwordHash: 'password_hash',
};

export async function actualizar(id, cambios, db = obtenerPool()) {
  const asignaciones = ['actualizado_en = now()'];
  const valores = [id];
  for (const [campo, valor] of Object.entries(cambios)) {
    if (!EDITABLES[campo]) continue;
    valores.push(valor);
    asignaciones.push(`${EDITABLES[campo]} = $${valores.length}`);
  }
  const { rows } = await db.query(
    `UPDATE usuarios SET ${asignaciones.join(', ')} WHERE id = $1 RETURNING ${COLUMNAS}`,
    valores,
  );
  return aUsuario(rows[0]);
}
