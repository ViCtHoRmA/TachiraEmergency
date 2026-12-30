import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// El .env vive en la raíz del monorepo, no en el workspace del servidor.
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().optional(),
  TEST_DATABASE_URL: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  OVERPASS_URL: z
    .string()
    .refine((v) => v.split(',').every((u) => URL.canParse(u.trim())), 'URL inválida')
    .default(
      'https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://overpass.private.coffee/api/interpreter',
    ),
  DEMO_PASSWORD: z.string().min(8).optional(),
  JWT_SECRET: z.string().min(32).optional(),
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  // Número de proxies inversos delante de la API (para obtener la IP real en el rate limiting).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const datos = esquema.parse(process.env);

/**
 * En las pruebas nunca se usa la base de datos de desarrollo: se usa `TEST_DATABASE_URL` o,
 * si no está definida, la misma URL con el sufijo `_test` en el nombre de la base de datos.
 */
function urlBaseDeDatos() {
  if (datos.NODE_ENV !== 'test') return datos.DATABASE_URL;
  if (datos.TEST_DATABASE_URL) return datos.TEST_DATABASE_URL;
  if (!datos.DATABASE_URL) return undefined;
  const url = new URL(datos.DATABASE_URL);
  url.pathname = `${url.pathname}_test`;
  return url.toString();
}

/** Configuración validada de la aplicación, leída de las variables de entorno. */
// En las pruebas se usan secretos fijos; en cualquier otro entorno deben venir del .env.
const SECRETOS_DE_PRUEBA = {
  JWT_SECRET: 'secreto-de-acceso-solo-para-las-pruebas',
  JWT_REFRESH_SECRET: 'secreto-de-refresco-solo-para-las-pruebas',
};

export const env = Object.freeze({
  ...(datos.NODE_ENV === 'test' ? SECRETOS_DE_PRUEBA : {}),
  ...Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== undefined)),
  databaseUrl: urlBaseDeDatos(),
  corsOrigins: datos.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
});
