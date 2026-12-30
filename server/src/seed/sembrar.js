import bcrypt from 'bcryptjs';
import { insertar } from '../repositories/establecimientos.js';
import { ESTABLECIMIENTOS_DEMO, USUARIOS_DEMO } from './datosDemo.js';

const MS_DIA = 24 * 60 * 60 * 1000;

/**
 * Carga los datos de demostración. Es idempotente: no duplica los establecimientos que ya
 * existen (por nombre) y actualiza los usuarios de demostración (por email).
 *
 * @param {{ query: Function }} db pool o cliente de una transacción
 * @param {{ password: string, ahora?: Date, rondasHash?: number }} opciones
 * @returns {Promise<{ establecimientos: number, usuarios: number }>}
 */
export async function sembrar(db, { password, ahora = new Date(), rondasHash = 12 }) {
  let establecimientos = 0;
  for (const { verificadoHaceDias, ...demo } of ESTABLECIMIENTOS_DEMO) {
    const existe = await db.query('SELECT 1 FROM establecimientos WHERE nombre = $1', [
      demo.nombre,
    ]);
    if (existe.rowCount > 0) continue;
    const fechaVerificacion =
      verificadoHaceDias === null ? null : new Date(ahora.getTime() - verificadoHaceDias * MS_DIA);
    await insertar({ ...demo, fechaVerificacion }, db);
    establecimientos += 1;
  }

  const hash = await bcrypt.hash(password, rondasHash);
  for (const usuario of USUARIOS_DEMO) {
    const { rows } = await db.query('SELECT id FROM establecimientos WHERE nombre = $1', [
      usuario.establecimiento ?? null,
    ]);
    await db.query(
      `INSERT INTO usuarios (email, password_hash, rol, establecimiento_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (lower(email)) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         rol = EXCLUDED.rol,
         establecimiento_id = EXCLUDED.establecimiento_id,
         actualizado_en = now()`,
      [usuario.email, hash, usuario.rol, rows[0]?.id ?? null],
    );
  }
  return { establecimientos, usuarios: USUARIOS_DEMO.length };
}
