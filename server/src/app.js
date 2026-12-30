import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger, serializadores } from './config/logger.js';
import { manejadorErrores, noEncontrado } from './middlewares/errores.js';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './docs/openapi.js';
import { crearRutas } from './routes/index.js';
import { exigirSecretos } from './services/tokens.js';

/**
 * Crea la aplicación Express (sin abrir el puerto, para poder probarla con Supertest).
 * @param {{ limites?: object }} [opciones] `limites` ajusta el rate limiting
 */
export function crearApp({ limites } = {}) {
  exigirSecretos();
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));
  app.use(pinoHttp({ logger, serializers: serializadores, wrapSerializers: false }));

  app.use('/api/v1', crearRutas(limites));
  app.get('/api/docs/openapi.json', (_req, res) => res.json(openapi));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openapi, { customSiteTitle: 'API · Táchira Emergencia' }),
  );

  app.use(noEncontrado);
  app.use(manejadorErrores);
  return app;
}
