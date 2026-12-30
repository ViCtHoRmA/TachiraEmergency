import { ESTADOS_REPORTE, TIPOS_REPORTE } from '@tachira/shared';
import { z } from 'zod';
import * as c from './comunes.js';

/** Datos propuestos que exige cada tipo de reporte. */
export const DATOS_POR_TIPO = {
  cerrado: z.strictObject({}),
  horario_cambiado: z.union([
    z.strictObject({ es24h: z.literal(true) }),
    z.strictObject({ horario: c.horario, es24h: z.literal(false).optional() }),
  ]),
  numero_incorrecto: z.strictObject({ telefonos: c.telefonos }),
  servicio_nuevo: z.strictObject({ servicio: c.servicio }),
  servicio_inexistente: z.strictObject({ servicio: c.servicio }),
  disponibilidad_medicamento: z.strictObject({
    medicamento: z.string().trim().min(2).max(80),
    disponible: z.boolean(),
  }),
};

export const crear = z
  .strictObject({
    establecimientoId: c.id,
    tipo: z.enum(TIPOS_REPORTE),
    datos: z.record(z.string(), z.unknown()).default({}),
    comentario: z.string().trim().max(500).optional(),
  })
  .transform((reporte, ctx) => {
    const datos = DATOS_POR_TIPO[reporte.tipo].safeParse(reporte.datos);
    if (!datos.success) {
      for (const issue of datos.error.issues) {
        ctx.addIssue({ code: 'custom', message: issue.message, path: ['datos', ...issue.path] });
      }
      return z.NEVER;
    }
    return { ...reporte, datos: datos.data };
  });

export const consultaListado = z.object({
  estado: z.enum(ESTADOS_REPORTE).default('pendiente'),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export const resolver = z.strictObject({ comentario: z.string().trim().max(500).optional() });
