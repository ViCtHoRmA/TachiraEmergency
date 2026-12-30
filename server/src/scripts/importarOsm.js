// Uso: npm run import:osm
// Importa de OpenStreetMap (Overpass API) los servicios de salud y auxilio de San Cristóbal.
import { env } from '../config/env.js';
import { cerrarPool } from '../db/pool.js';
import { importarOsm } from '../osm/importador.js';

try {
  console.log('Consultando Overpass…');
  const r = await importarOsm({ url: env.OVERPASS_URL });
  console.log(
    `Elementos recibidos: ${r.recibidos}. Válidos: ${r.validos}. ` +
      `Insertados: ${r.insertados}. Actualizados: ${r.actualizados}. ` +
      `Omitidos (verificados por otra fuente o con una edición más reciente): ${r.omitidos}.`,
  );
} catch (error) {
  console.error(`No se pudo completar la importación: ${error.message}`);
  process.exitCode = 1;
} finally {
  await cerrarPool();
}
