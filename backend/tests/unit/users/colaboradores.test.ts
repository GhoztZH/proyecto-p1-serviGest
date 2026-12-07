import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../../../src/shared/db/database.js';
import { errorHandler } from '../../../src/shared/http/error-handler.js';
import { PgUserRepository } from '../../../src/modules/users/infrastructure/pg-user.repository.js';
import { userRoutes } from '../../../src/modules/users/presentation/user.routes.js';
import type { UserService } from '../../../src/modules/users/application/user.service.js';
import { admin, coordinador } from '../../support/usuarios-prueba.js';

describe('listado de colaboradores: personal de ODÍN, sin clientes', () => {
  it('el SQL siempre excluye a los usuarios con rol CLIENTE, con o sin otros filtros', async () => {
    const query = vi.fn(async (_sql: string, _params?: unknown[]) => []);
    const one = vi.fn(async (_sql: string, _params?: unknown[]) => ({ total: 0 }));
    const repo = new PgUserRepository({ query, one } as unknown as Database);

    await repo.listar({ limit: 10, offset: 0 });
    await repo.listar({ limit: 10, offset: 0, q: 'ana', rol: 'COORDINADOR', activo: true });

    const consultas = [...one.mock.calls, ...query.mock.calls].map((c) => String(c[0]));
    expect(consultas).toHaveLength(4);
    for (const sql of consultas) expect(sql).toContain("r.codigo <> 'CLIENTE'");
    // el filtro de rol sigue siendo parámetro (no se interpola)
    const llamadas = one.mock.calls as unknown as Array<[string, unknown[]]>;
    expect(llamadas[1]![1]).toEqual(['%ana%', 'COORDINADOR', true]);
  });

  function app() {
    const service = {
      listar: vi.fn(async () => ({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } })),
      eliminarInterno: vi.fn(async () => {}),
      actualizarInterno: vi.fn(async () => ({ id: 20 })),
    };
    const authenticate: RequestHandler = (req, _res, next) => {
      req.auth = req.header('x-test-user') === 'coordinador' ? coordinador : admin;
      next();
    };
    const a = express();
    a.use(express.json());
    a.use('/api', userRoutes(service as unknown as UserService, authenticate));
    a.use(errorHandler);
    return { a, service };
  }

  it('acepta filtrar por ADMIN, COORDINADOR y TECNICO', async () => {
    const { a, service } = app();
    for (const rol of ['ADMIN', 'COORDINADOR', 'TECNICO']) {
      expect((await request(a).get(`/api/usuarios?rol=${rol}`)).status, rol).toBe(200);
    }
    expect(service.listar).toHaveBeenCalledTimes(3);
  });

  it('rechaza (422) filtrar por CLIENTE: ese rol se gestiona en /clientes', async () => {
    const { a, service } = app();
    const res = await request(a).get('/api/usuarios?rol=CLIENTE');
    expect(res.status).toBe(422);
    expect(res.body.error.details[0].campo).toBe('rol');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('sigue siendo exclusivo del administrador (403 para el coordinador)', async () => {
    const { a } = app();
    expect((await request(a).get('/api/usuarios').set('x-test-user', 'coordinador')).status).toBe(403);
  });

  it('DELETE /usuarios/:id → 204 y delega en el servicio con el actor; id inválido → 422', async () => {
    const { a, service } = app();
    const res = await request(a).delete('/api/usuarios/20');
    expect(res.status).toBe(204);
    expect(service.eliminarInterno).toHaveBeenCalledWith(20, expect.objectContaining({ actor: expect.objectContaining({ id: 1 }) }));
    expect((await request(a).delete('/api/usuarios/abc')).status).toBe(422);
  });

  it('DELETE /usuarios/:id es exclusivo del administrador (403 al coordinador, sin llegar al servicio)', async () => {
    const { a, service } = app();
    expect((await request(a).delete('/api/usuarios/20').set('x-test-user', 'coordinador')).status).toBe(403);
    expect(service.eliminarInterno).not.toHaveBeenCalled();
  });

  it('PUT /usuarios/:id acepta cambiar entre ADMIN y COORDINADOR y rechaza TECNICO, CLIENTE o roles inventados (422)', async () => {
    const { a, service } = app();
    for (const rol of ['ADMIN', 'COORDINADOR']) expect((await request(a).put('/api/usuarios/20').send({ rol })).status, rol).toBe(200);
    expect(service.actualizarInterno).toHaveBeenLastCalledWith(20, { rol: 'COORDINADOR' }, expect.anything());
    for (const rol of ['TECNICO', 'CLIENTE', 'SUPER']) {
      const res = await request(a).put('/api/usuarios/20').send({ rol });
      expect(res.status, rol).toBe(422);
      expect(res.body.error.details[0].campo).toBe('rol');
    }
  });
});
