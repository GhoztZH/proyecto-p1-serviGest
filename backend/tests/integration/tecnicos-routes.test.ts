import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../src/shared/domain/auth-user.js';
import { errorHandler } from '../../src/shared/http/error-handler.js';
import { TecnicoService } from '../../src/modules/technicians/application/tecnico.service.js';
import { tecnicoRoutes } from '../../src/modules/technicians/presentation/tecnico.routes.js';
import { cuentasFalsas, fichaBase, repoTecnicosEnMemoria } from '../support/tecnico-fakes.js';

const ficha = { ...fichaBase, carga_actual: 2, especialidades: [] };

const usuarios: Record<string, AuthUser> = {
  tecnico: { id: 11, email: 'carlos@example.test', nombre: 'Carlos Vera', rol: 'TECNICO', clienteId: null, tecnicoId: 4 },
  admin: { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null },
  coordinador: { id: 2, email: 'coord@example.test', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null },
  cliente: { id: 30, email: 'cli@example.test', nombre: 'Cliente', rol: 'CLIENTE', clienteId: 7, tecnicoId: null },
};

/** Autenticación simulada: el encabezado X-Test-User elige el usuario. */
const authenticate: RequestHandler = (req, _res, next) => {
  const usuario = usuarios[req.header('x-test-user') ?? ''];
  if (usuario) req.auth = usuario;
  next();
};

function makeApp(fichaDelTecnico = ficha, overrides: Parameters<typeof repoTecnicosEnMemoria>[1] = {}) {
  const repo = repoTecnicosEnMemoria(fichaDelTecnico, overrides);
  const service = new TecnicoService(repo, { registrar: vi.fn(async () => {}) }, { run: async (work) => work(), afterCommit: vi.fn() }, cuentasFalsas());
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

  it('GET /api/tecnicos lista con paginación para gestión y lo niega al técnico', async () => {
    const { app } = makeApp();
    const ok = await request(app).get('/api/tecnicos?disponible=true&page=1&limit=10').set('x-test-user', 'coordinador');
    expect(ok.status).toBe(200);
    expect(ok.body.meta).toMatchObject({ page: 1, limit: 10, total: 1 });
    const no = await request(app).get('/api/tecnicos').set('x-test-user', 'tecnico');
    expect(no.status).toBe(403);
  });

  it('POST /api/tecnicos solo para ADMIN y valida el cuerpo', async () => {
    const { app } = makeApp();
    const cuerpo = { nombre: 'Ana Ruiz', email: 'ana@example.test', password: 'Segura2026', cedula: '1710034065', especialidades: [1] };
    expect((await request(app).post('/api/tecnicos').set('x-test-user', 'coordinador').send(cuerpo)).status).toBe(403);
    const mal = await request(app).post('/api/tecnicos').set('x-test-user', 'admin').send({ ...cuerpo, especialidades: [] });
    expect(mal.status).toBe(422);
    const ok = await request(app).post('/api/tecnicos').set('x-test-user', 'admin').send(cuerpo);
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ cedula: '1710034065', especialidades: [{ id: 1 }] });
  });

  it('PUT y DELETE /api/tecnicos/:id son exclusivos del ADMIN', async () => {
    const { app } = makeApp();
    expect((await request(app).put('/api/tecnicos/4').set('x-test-user', 'coordinador').send({ disponible: false })).status).toBe(403);
    const put = await request(app).put('/api/tecnicos/4').set('x-test-user', 'admin').send({ max_solicitudes_activas: 7 });
    expect(put.status).toBe(200);
    expect(put.body.max_solicitudes_activas).toBe(7);
    // Con solicitudes activas (la ficha de prueba tiene 2) no se elimina: 409 con el motivo.
    const conCarga = await request(app).delete('/api/tecnicos/4').set('x-test-user', 'admin');
    expect(conCarga.status).toBe(409);
    expect(conCarga.body.error.details).toMatchObject({ motivo: 'CARGA_ACTIVA', activas: 2 });
  });

  it('DELETE /api/tecnicos/:id elimina al técnico sin trabajos ni historial (204) y el coordinador no puede (403)', async () => {
    const { app, repo } = makeApp({ ...ficha, carga_actual: 0 });
    expect((await request(app).delete('/api/tecnicos/4').set('x-test-user', 'coordinador')).status).toBe(403);
    expect((await request(app).delete('/api/tecnicos/4').set('x-test-user', 'admin')).status).toBe(204);
    expect(repo.eliminar).toHaveBeenCalledWith(4);
  });

  it('DELETE responde 409 HISTORIAL si ya atendió solicitudes (la pantalla ofrece desactivarlo)', async () => {
    const { app, repo } = makeApp({ ...ficha, carga_actual: 0 }, { tieneAsignaciones: vi.fn(async () => true) });
    const res = await request(app).delete('/api/tecnicos/4').set('x-test-user', 'admin');
    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual({ motivo: 'HISTORIAL' });
    expect(repo.eliminar).not.toHaveBeenCalled();
  });
});
