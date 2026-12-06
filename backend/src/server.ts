import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { router as healthRouter } from './routes.js';
import { createContainer } from './container.js';
import { errorHandler } from './shared/http/error-handler.js';

export function createServer(): Express {
  const app = express();
  const container = createContainer();

  // Middlewares
  app.use(helmet());
  const allowedOrigin = process.env.FRONTEND_URL ?? 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    }),
  );

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Rutas base de salud / comprobación
  app.use('/api', healthRouter);

  // Montar enrutadores modulares bajo /api
  for (const moduleRouter of container.routers) {
    app.use('/api', moduleRouter);
  }

  // Ruta no definida en ningún módulo: 404 explícito (no debe requerir autenticación).
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NO_ENCONTRADO', message: 'Recurso no encontrado' } });
  });

  // Manejador global de errores
  app.use(errorHandler);

  return app;
}
