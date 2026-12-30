import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger, serializadores } from './config/logger.js';
import { manejadorErrores, noEncontrado } from './middlewares/errores.js';
import { rutas } from './routes/index.js';

/** Crea la aplicación Express (sin abrir el puerto, para poder probarla con Supertest). */
export function crearApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));
  app.use(pinoHttp({ logger, serializers: serializadores, wrapSerializers: false }));

  app.use('/api/v1', rutas);

  app.use(noEncontrado);
  app.use(manejadorErrores);
  return app;
}
