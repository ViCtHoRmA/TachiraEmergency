import { DIAS_SEMANA, SERVICIOS, TIPOS_ESTABLECIMIENTO, aMinutos } from '@tachira/shared';
import { z } from 'zod';

export const id = z.coerce.number().int().positive();
export const paramsId = z.object({ id });

/** Lista separada por comas («a,b») o repetida en la cadena de consulta. */
export const listaDe = (valores) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',').filter(Boolean) : v),
    z.array(z.enum(valores)).min(1),
  );

export const booleanoDeConsulta = z.enum(['true', 'false']).transform((v) => v === 'true');

const hora = z.string().refine((v) => aMinutos(v) !== null, 'La hora debe tener el formato HH:MM');
const intervalo = z.strictObject({ abre: hora, cierra: hora });

/** Horario estructurado: por día, una lista de intervalos (pueden cruzar la medianoche). */
export const horario = z
  .strictObject(
    Object.fromEntries(DIAS_SEMANA.map((d) => [d, z.array(intervalo).max(6).optional()])),
  )
  .refine((h) => Object.values(h).some((lista) => lista?.length), 'El horario está vacío');

export const telefono = z
  .string()
  .trim()
  .regex(/^\+?[\d\s()-]{3,20}$/, 'Teléfono inválido');

export const telefonos = z.array(telefono).max(6);
export const servicio = z.enum(SERVICIOS);
export const servicios = z
  .array(servicio)
  .max(SERVICIOS.length)
  .transform((lista) => [...new Set(lista)]);
export const tipo = z.enum(TIPOS_ESTABLECIMIENTO);
export const latitud = z.number().min(-90).max(90);
export const longitud = z.number().min(-180).max(180);
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const password = z.string().min(8, 'Mínimo 8 caracteres').max(72, 'Máximo 72 caracteres');
