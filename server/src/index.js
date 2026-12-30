import { crearApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

crearApp().listen(env.PORT, () => {
  logger.info(`API escuchando en http://localhost:${env.PORT}/api/v1`);
});
