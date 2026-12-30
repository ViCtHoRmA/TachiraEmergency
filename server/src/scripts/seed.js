// Uso: npm run seed
// Carga establecimientos y usuarios de demostración (uno por rol).
import { env } from '../config/env.js';
import { cerrarPool, transaccion } from '../db/pool.js';
import { USUARIOS_DEMO } from '../seed/datosDemo.js';
import { sembrar } from '../seed/sembrar.js';

if (!env.DEMO_PASSWORD) {
  console.error('Define DEMO_PASSWORD en el archivo .env (mínimo 8 caracteres).');
  process.exit(1);
}

try {
  const r = await transaccion((db) => sembrar(db, { password: env.DEMO_PASSWORD }));
  console.log(`Establecimientos de demostración insertados: ${r.establecimientos}.`);
  console.log(`Usuarios de demostración: ${USUARIOS_DEMO.map((u) => u.email).join(', ')}.`);
} catch (error) {
  console.error(`No se pudo cargar el seed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await cerrarPool();
}
