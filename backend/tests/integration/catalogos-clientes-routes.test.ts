import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../src/shared/domain/auth-user.js';
import { errorHandler } from '../../src/shared/http/error-handler.js';
import { CatalogoService } from '../../src/modules/catalogs/application/catalogo.service.js';
import type { CatalogoRepository } from '../../src/modules/catalogs/domain/catalogo.types.js';
import { catalogoRoutes } from '../../src/modules/catalogs/presentation/catalogo.routes.js';
import { ClienteService } from '../../src/modules/clients/application/cliente.service.js';
import type { ClienteRepository } from '../../src/modules/clients/domain/cliente.types.js';
import { clienteRoutes } from '../../src/modules/clients/presentation/cliente.routes.js';
import { ParametroService } from '../../src/modules/parameters/application/parametro.service.js';
import { parametroRoutes } from '../../src/modules/parameters/presentation/parametro.routes.js';

const usuarios: Record<string, AuthUser> = {
  admin: { id: 1, email: 'a@x.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null },
  coordinador: { id: 2, email: 'c@x.test', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null },
  tecnico: { id: 3, email: 't@x.test', nombre: 'Tec', rol: 'TECNICO', clienteId: null, tecnicoId: 1 },
};

const authenticate: RequestHandler = (req, _res, next) => {
  const usuario = usuarios[req.header('x-test-user') ?? ''];
  if (usuario) req.auth = usuario;
  next();
};

function makeApp() {
  const uow = { run: async <T>(w: () => Promise<T>) => w(), afterCommit: vi.fn() };
  const audit = { registrar: vi.fn(async () => {}) };
  const catalogoRepo = {
    listarPrioridades: vi.fn(async () => [{ id: 1, codigo: 'BAJA', nombre: 'Baja', horas_plazo: 72, orden: 1 }]),
    listarCategorias: vi.fn(async () => []),
    crearEspecialidad: vi.fn(async () => 1),
    buscarEspecialidad: vi.fn(async () => ({ id: 1, nombre: 'Redes', descripcion: null, activo: true, total_tecnicos: 0, total_categorias: 0 })),
  } as unknown as CatalogoRepository;
  const clienteRepo = { listar: vi.fn(async () => ({ filas: [], total: 0 })) } as unknown as ClienteRepository;
  const cuentas = { crear: vi.fn(), actualizar: vi.fn(), eliminarODesactivar: vi.fn(), tieneActividad: vi.fn(async () => false) };
  const parametroRepo = { listar: vi.fn(async () => []), buscar: vi.fn(async () => undefined), guardar: vi.fn(async () => {}) };

  const app = express();
  app.use(express.json());
  app.use('/api', catalogoRoutes(new CatalogoService(catalogoRepo, audit, uow), authenticate));
  app.use('/api', clienteRoutes(new ClienteService(clienteRepo, audit, uow, cuentas), authenticate));
  app.use('/api', parametroRoutes(new ParametroService(parametroRepo, audit, uow), authenticate));
  app.use(errorHandler);
  return app;
}

describe('rutas de catálogos, clientes y parámetros', () => {
  it('los catálogos se leen con cualquier sesión, también por el alias /catalogos', async () => {
    const app = makeApp();
    const r = await request(app).get('/api/catalogos/prioridades').set('x-test-user', 'tecnico');
    expect(r.status).toBe(200);
    expect(r.body.data[0]).toMatchObject({ codigo: 'BAJA', horas_plazo: 72 });
  });

  it('solo el ADMIN crea especialidades', async () => {
    const app = makeApp();
    expect((await request(app).post('/api/especialidades').set('x-test-user', 'coordinador').send({ nombre: 'Redes' })).status).toBe(403);
    expect((await request(app).post('/api/especialidades').set('x-test-user', 'admin').send({ nombre: 'R' })).status).toBe(422);
    expect((await request(app).post('/api/especialidades').set('x-test-user', 'admin').send({ nombre: 'Redes' })).status).toBe(201);
  });

  it('el coordinador consulta clientes pero no los crea; el técnico no los ve', async () => {
    const app = makeApp();
    expect((await request(app).get('/api/clientes').set('x-test-user', 'coordinador')).status).toBe(200);
    expect((await request(app).post('/api/clientes').set('x-test-user', 'coordinador').send({})).status).toBe(403);
    expect((await request(app).get('/api/clientes').set('x-test-user', 'tecnico')).status).toBe(403);
  });

  it('parámetros: gestión los consulta y PUT valida el valor', async () => {
    const app = makeApp();
    const lista = await request(app).get('/api/parametros').set('x-test-user', 'coordinador');
    expect(lista.status).toBe(200);
    expect(lista.body.data.map((p: { clave: string }) => p.clave)).toContain('UMBRAL_POR_VENCER_PCT');
    expect((await request(app).put('/api/parametros/UMBRAL_POR_VENCER_PCT').set('x-test-user', 'admin').send({ valor: '120' })).status).toBe(422);
    expect((await request(app).put('/api/parametros/NO_EXISTE').set('x-test-user', 'admin').send({ valor: '1' })).status).toBe(404);
  });
});
