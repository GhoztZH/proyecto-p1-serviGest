import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../src/shared/http/error-handler.js';
import { UnauthorizedError } from '../../src/shared/domain/errors.js';
import { solicitudRoutes, type SolicitudUseCases } from '../../src/modules/requests/presentation/routes/solicitud.routes.js';
import type { AlmacenAdjuntos } from '../../src/modules/requests/domain/interfaces/solicitud.repository.js';

/** Simula el `authenticate` real: exige un Authorization Bearer. */
const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(new UnauthorizedError());
  req.auth = { id: 1, email: 'a@a.com', nombre: 'A', rol: 'ADMIN', clienteId: null, tecnicoId: null };
  next();
};

const usecasesStub = {} as unknown as SolicitudUseCases;
const almacenStub = {} as unknown as AlmacenAdjuntos;
const recibirAdjuntos: RequestHandler = (_req, _res, next) => next();

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', solicitudRoutes(usecasesStub, almacenStub, recibirAdjuntos, authenticate));
  // Mismo 404 explícito que agrega server.ts para rutas no definidas en ningún módulo.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NO_ENCONTRADO', message: 'Recurso no encontrado' } });
  });
  app.use(errorHandler);
  return app;
}

describe('D10: una ruta inexistente responde 404, no 401', () => {
  it('GET /api/no-existe sin token responde 404 (antes: 401, por el router.use(authenticate) global)', async () => {
    const app = buildApp();
    const respuesta = await request(app).get('/api/no-existe');
    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.code).toBe('NO_ENCONTRADO');
  });

  it('una ruta real de /solicitudes sigue exigiendo autenticación', async () => {
    const app = buildApp();
    const respuesta = await request(app).get('/api/solicitudes');
    expect(respuesta.status).toBe(401);
  });

  it('con un token válido, la misma ruta real sigue siendo accesible', async () => {
    const app = buildApp();
    usecasesStub.consultar = {
      listar: vi.fn(async () => ({ data: [], total: 0 })),
    } as unknown as SolicitudUseCases['consultar'];

    const respuesta = await request(app).get('/api/solicitudes').set('Authorization', 'Bearer x');
    expect(respuesta.status).toBe(200);
  });
});
