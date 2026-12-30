import { FUENTES, NIVELES_CONFIANZA, SERVICIOS, TIPOS_ESTABLECIMIENTO } from '@tachira/shared';
import { z } from 'zod';
import * as c from './comunes.js';

const bbox = z
  .string()
  .transform((v) => v.split(',').map(Number))
  .refine(
    (n) =>
      n.length === 4 &&
      n.every(Number.isFinite) &&
      Math.abs(n[0]) <= 90 &&
      Math.abs(n[2]) <= 90 &&
      Math.abs(n[1]) <= 180 &&
      Math.abs(n[3]) <= 180 &&
      n[0] < n[2] &&
      n[1] < n[3],
    'bbox debe ser «sur,oeste,norte,este»',
  );

export const consultaListado = z.object({
  tipo: c.listaDe(TIPOS_ESTABLECIMIENTO).optional(),
  servicio: c.listaDe(SERVICIOS).optional(),
  abierto: c.booleanoDeConsulta.optional(),
  es24h: c.booleanoDeConsulta.optional(),
  q: z.string().trim().max(80).optional(),
  bbox: bbox.optional(),
  incluirInactivos: c.booleanoDeConsulta.optional(),
  limite: z.coerce.number().int().min(1).max(2000).default(2000),
  desplazamiento: z.coerce.number().int().min(0).default(0),
});

const campos = {
  nombre: z.string().trim().min(2).max(120),
  tipo: c.tipo,
  direccion: z.string().trim().max(240).nullable(),
  lat: c.latitud,
  lng: c.longitud,
  telefonos: c.telefonos,
  servicios: c.servicios,
  es24h: z.boolean(),
  horario: c.horario.nullable(),
  fuente: z.enum(FUENTES),
  nivelConfianza: z.enum(NIVELES_CONFIANZA),
};

export const crear = z.strictObject({
  ...campos,
  direccion: campos.direccion.optional(),
  telefonos: campos.telefonos.optional(),
  servicios: campos.servicios.optional(),
  es24h: campos.es24h.optional(),
  horario: campos.horario.optional(),
  fuente: campos.fuente.optional(),
  nivelConfianza: campos.nivelConfianza.optional(),
});

export const editar = z
  .strictObject({ ...campos, activo: z.boolean() })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'No se envió ningún cambio')
  .refine(
    (d) => (d.lat === undefined) === (d.lng === undefined),
    'lat y lng deben enviarse juntos',
  );
