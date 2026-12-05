import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../src/shared/domain/auth-user.js';
import { errorHandler } from '../../src/shared/http/error-handler.js';
import { TecnicoService } from '../../src/modules/technicians/application/tecnico.service.js';
import type { Tecnico, TecnicoRepository } from '../../src/modules/technicians/domain/tecnico.types.js';
import { tecnicoRoutes } from '../../src/modules/technicians/presentation/tecnico.routes.js';

const ficha: Tecnico = {
  id: 4,
  usuario_id: 11,
  nombre: 'Carlos Vera',
  email: 'carlos@example.test',
  cedula: '0912345678',
  telefono: null,
  disponible: true,
  max_solicitudes_activas: 5,
  carga_actual: 2,
  activo: true,
  especialidades: [],
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
};

const usuarios: Record<string, AuthUser> = {
  tecnico: { id: 11, email: 'carlos@example.test', nombre: 'Carlos Vera', rol: 'TECNICO', clienteId: null, tecnicoId: 4 },
  coordinador: { id: 2, email: 'coord@example.test', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null },
  cliente: { id: 30, email: 'cli@example.test', nombre: 'Cliente', rol: 'CLIENTE', clienteId: 7, tecnicoId: null },
};

/** Autenticación simulada: el encabezado X-Test-User elige el usuario. */
const authenticate: RequestHandler = (req, _res, next) => {
  const usuario = usuarios[req.header('x-test-user') ?? ''];
  if (usuario) req.auth = usuario;
  next();
};

function makeApp() {
  let actual = { ...ficha };
  const repo: TecnicoRepository = {
    buscarPorId: vi.fn(async (id: number) => (id === ficha.id ? { ...actual } : undefined)),
    cambiarDisponibilidad: vi.fn(async (_id: number, disponible: boolean) => {
      actual = { ...actual, disponible };
    }),
  };
  const service = new TecnicoService(repo, { registrar: vi.fn(async () => {}) }, { run: async (work) => work(), afterCommit: vi.fn() });
  const app = express();
  app.use(express.json());
  app.use('/api', tecnicoRoutes(service, authenticate));
  app.use(errorHandler);
  return { app, repo };
}

describe('rutas del técnico', () => {
  it('PATCH /api/tecnicos/me/disponibilidad cambia la disponibilidad del técnico autenticado', async () => {
    const { app, repo } = makeApp();
    const res = await request(app).patch('/api/tecnicos/me/disponibilidad').set('x-test-user', 'tecnico').send({ disponible: false });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 4, disponible: false, carga_actual: 2 });
    expect(repo.cambiarDisponibilidad).toHaveBeenCalledWith(4, false);
  });

  it('PATCH responde 422 VALIDACION si disponible no es booleano', async () => {
    const { app } = makeApp();
    const res = await request(app).patch('/api/tecnicos/me/disponibilidad').set('x-test-user', 'tecnico').send({ disponible: 'no' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDACION');
    expect(res.body.error.details[0].campo).toBe('disponible');
  });

  it('PATCH responde 403 PROHIBIDO a un coordinador', async () => {
    const { app } = makeApp();
    const res = await request(app).patch('/api/tecnicos/me/disponibilidad').set('x-test-user', 'coordinador').send({ disponible: false });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PROHIBIDO');
  });

  it('PATCH responde 401 sin sesión', async () => {
    const { app } = makeApp();
    const res = await request(app).patch('/api/tecnicos/me/disponibilidad').send({ disponible: false });
    expect(res.status).toBe(401);
  });

  it('GET /api/tecnicos/:id devuelve la ficha propia y prohíbe la de otro técnico o a un cliente', async () => {
    const { app } = makeApp();
    const propia = await request(app).get('/api/tecnicos/4').set('x-test-user', 'tecnico');
    expect(propia.status).toBe(200);
    expect(propia.body.nombre).toBe('Carlos Vera');

    const otra = await request(app).get('/api/tecnicos/9').set('x-test-user', 'tecnico');
    expect(otra.status).toBe(403);

    const cliente = await request(app).get('/api/tecnicos/4').set('x-test-user', 'cliente');
    expect(cliente.status).toBe(403);
  });

  it('GET /api/tecnicos/:id devuelve 404 al coordinador si no existe', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/tecnicos/99').set('x-test-user', 'coordinador');
    expect(res.status).toBe(404);
  });
});
