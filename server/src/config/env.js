import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// El .env vive en la raíz del monorepo, no en el workspace del servidor.
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
});

const datos = esquema.parse(process.env);

/** Configuración validada de la aplicación, leída de las variables de entorno. */
export const env = Object.freeze({
  ...datos,
  corsOrigins: datos.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
});
