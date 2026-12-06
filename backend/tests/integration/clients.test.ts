import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../src/shared/domain/auth-user.js';
import { errorHandler } from '../../src/shared/http/error-handler.js';
import type { AuditLogger, CuentasUsuario } from '../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../src/shared/application/unit-of-work.js';
import { ClientService } from '../../src/modules/clients/application/client.service.js';
import type { ClienteDetalle, ClientRepository, Sede } from '../../src/modules/clients/domain/client.types.js';
import { clientRoutes } from '../../src/modules/clients/presentation/client.routes.js';

const usuarios: Record<string, AuthUser> = {
  admin: { id: 1, email: 'admin@servigest.ec', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null },
  coord: { id: 2, email: 'coord@servigest.ec', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null },
  cliente: { id: 3, email: 'cli@servigest.ec', nombre: 'Cliente', rol: 'CLIENTE', clienteId: 7, tecnicoId: null },
  tecnico: { id: 4, email: 'tec@servigest.ec', nombre: 'Tecnico', rol: 'TECNICO', clienteId: null, tecnicoId: 5 },
};

const sedeDemo: Sede = {
  id: 10,
  cliente_id: 7,
  nombre: 'Matriz',
  direccion: 'Av. 9 de Octubre 100',
  activo: true,
  created_at: new Date('2026-01-01T00:00:00Z'),
};

const clienteDemo: ClienteDetalle = {
  id: 7,
  usuario_id: 3,
  identificacion: '0999999999001',
  razon_social: 'Empresa Demo S.A.',
  email: 'contacto@empresademo.ec',
  telefono: '042000000',
  direccion: 'Av. 9 de Octubre 100',
  activo: true,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z'),
  cuenta_email: 'cli@servigest.ec',
  cuenta_activo: true,
  sedes: [sedeDemo],
};

function buildApp(repoOverrides: Partial<ClientRepository> = {}) {
  const repo: ClientRepository = {
    listar: vi.fn(async () => ({
      filas: [{ ...clienteDemo, total_sedes: 1 }],
      total: 1,
    })),
    buscarPorId: vi.fn(async (id: number) => (id === 7 ? clienteDemo : undefined)),
    existeIdentificacion: vi.fn(async () => false),
    crear: vi.fn(async () => 7),
    actualizar: vi.fn(async () => {}),
    tieneSolicitudes: vi.fn(async () => false),
    eliminar: vi.fn(async () => {}),
    listarSedes: vi.fn(async () => [sedeDemo]),
    buscarSede: vi.fn(async () => sedeDemo),
    existeNombreSede: vi.fn(async () => false),
    crearSede: vi.fn(async () => sedeDemo),
    actualizarSede: vi.fn(async () => sedeDemo),
    sedeTieneSolicitudes: vi.fn(async () => false),
    eliminarSede: vi.fn(async () => {}),
    ...repoOverrides,
  };
  const cuentas: CuentasUsuario = {
    crear: vi.fn(async () => 3),
    actualizar: vi.fn(async () => {}),
    eliminarODesactivar: vi.fn(async () => {}),
  };
  const audit: AuditLogger = { registrar: vi.fn(async () => {}) };
  const uow: UnitOfWork = { run: async (work) => work(), afterCommit: () => {} };
  const service = new ClientService(repo, cuentas, audit, uow);

  const app = express();
  app.use(express.json());
  app.use('/api', clientRoutes(service, (req, res, next) => {
    const key = String(req.headers['x-role'] ?? '');
    if (!usuarios[key]) {
      res.status(401).json({ error: { code: 'NO_AUTENTICADO', message: 'Autenticación requerida' } });
      return;
    }
    req.auth = usuarios[key];
    next();
  }));
  app.use(errorHandler);
  return { app, repo };
}

describe('clients HTTP integration', () => {
  it('enforces role authorization across ADMIN, COORDINADOR, CLIENTE, and TECNICO', async () => {
    const { app } = buildApp();

    // Unauthenticated -> 401
    expect((await request(app).get('/api/clientes')).status).toBe(401);

    // ADMIN and COORDINADOR can list clients; CLIENTE and TECNICO get 403
    expect((await request(app).get('/api/clientes').set('x-role', 'admin')).status).toBe(200);
    expect((await request(app).get('/api/clientes').set('x-role', 'coord')).status).toBe(200);
    expect((await request(app).get('/api/clientes').set('x-role', 'cliente')).status).toBe(403);
    expect((await request(app).get('/api/clientes').set('x-role', 'tecnico')).status).toBe(403);

    // COORDINADOR cannot create, edit, or delete master data -> 403
    const payload = {
      identificacion: '0999999999001',
      razon_social: 'Nueva Empresa S.A.',
      email: 'info@nueva.ec',
    };
    expect((await request(app).post('/api/clientes').set('x-role', 'coord').send(payload)).status).toBe(403);
    expect((await request(app).put('/api/clientes/7').set('x-role', 'coord').send({ razon_social: 'X' })).status).toBe(403);
    expect((await request(app).delete('/api/clientes/7').set('x-role', 'coord')).status).toBe(403);
    expect((await request(app).post('/api/clientes/7/sedes').set('x-role', 'coord').send({ nombre: 'Sur', direccion: 'Av Sur' })).status).toBe(403);

    // CLIENTE can view own company and sedes (200), but gets 404 on another client's id
    const ownClient = await request(app).get('/api/clientes/7').set('x-role', 'cliente');
    expect(ownClient.status).toBe(200);
    expect(ownClient.body.razon_social).toBe('Empresa Demo S.A.');

    const ownSedes = await request(app).get('/api/clientes/7/sedes').set('x-role', 'cliente');
    expect(ownSedes.status).toBe(200);
    expect(ownSedes.body.data).toHaveLength(1);

    expect((await request(app).get('/api/clientes/999').set('x-role', 'cliente')).status).toBe(404);
    expect((await request(app).get('/api/clientes/999/sedes').set('x-role', 'cliente')).status).toBe(404);
  });

  it('validates payloads and returns 201/409/422 properly for ADMIN', async () => {
    const { app } = buildApp();

    const bad = await request(app)
      .post('/api/clientes')
      .set('x-role', 'admin')
      .send({ identificacion: '123', razon_social: 'A', email: 'mal' });
    expect(bad.status).toBe(422);
    expect(bad.body.error.code).toBe('VALIDACION');

    const created = await request(app)
      .post('/api/clientes')
      .set('x-role', 'admin')
      .send({
        identificacion: '0999999999001',
        razon_social: 'Empresa Demo S.A.',
        email: 'contacto@empresademo.ec',
        sedes: [{ nombre: 'Matriz', direccion: 'Av. 9 de Octubre 100' }],
      });
    expect(created.status).toBe(201);
    expect(created.body.id).toBe(7);

    const { app: conflictApp } = buildApp({ tieneSolicitudes: vi.fn(async () => true) });
    const delConflict = await request(conflictApp).delete('/api/clientes/7').set('x-role', 'admin');
    expect(delConflict.status).toBe(409);
    expect(delConflict.body.error.code).toBe('CONFLICTO');
  });
});
