// Uso: npm run migrate            → aplica las migraciones pendientes
//      npm run migrate:down       → revierte la última migración
import { env } from '../config/env.js';
import { migrar } from '../db/migraciones.js';

const direccion = process.argv[2] === 'down' ? 'down' : 'up';

if (!env.databaseUrl) {
  console.error('Falta la variable de entorno DATABASE_URL (revisa el archivo .env).');
  process.exit(1);
}

const aplicadas = await migrar(env.databaseUrl, { direccion });
console.log(
  aplicadas.length === 0
    ? 'No hay migraciones pendientes.'
    : `Migraciones ${direccion === 'up' ? 'aplicadas' : 'revertidas'}: ${aplicadas.map((m) => m.name).join(', ')}`,
);
