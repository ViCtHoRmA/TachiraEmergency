import { ROLES } from '@tachira/shared';
import { z } from 'zod';
import * as c from './comunes.js';

const requiereEstablecimiento = (d) => d.rol !== 'institucion' || d.establecimientoId != null;
const MENSAJE = 'Una cuenta de institución debe estar vinculada a un establecimiento';

export const login = z.strictObject({ email: c.email, password: z.string().min(1).max(72) });
export const refresh = z.strictObject({ refreshToken: z.string().min(1) });

/** Registro público: solo crea solicitudes de cuenta de institución. */
export const registro = z.strictObject({
  email: c.email,
  password: c.password,
  establecimientoId: c.id,
});

export const crear = z
  .strictObject({
    email: c.email,
    password: c.password,
    rol: z.enum(ROLES),
    establecimientoId: c.id.nullable().optional(),
  })
  .refine(requiereEstablecimiento, MENSAJE);

export const editar = z
  .strictObject({
    rol: z.enum(ROLES),
    establecimientoId: c.id.nullable(),
    activo: z.boolean(),
    password: c.password,
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'No se envió ningún cambio');
