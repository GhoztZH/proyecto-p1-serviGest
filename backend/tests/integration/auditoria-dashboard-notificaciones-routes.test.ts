import ExcelJS from 'exceljs';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AuditoriaService } from '../../src/modules/audit/application/auditoria.service.js';
import type { RegistroAuditoriaVista } from '../../src/modules/audit/domain/auditoria.types.js';
import { auditoriaRoutes } from '../../src/modules/audit/presentation/auditoria.routes.js';
import { IndicadoresService } from '../../src/modules/dashboard/application/indicadores.service.js';
import { dashboardRoutes } from '../../src/modules/dashboard/presentation/dashboard.routes.js';
import { NotificacionService } from '../../src/modules/notifications/application/notificacion.service.js';
import { notificacionRoutes } from '../../src/modules/notifications/presentation/notificacion.routes.js';
import { errorHandler } from '../../src/shared/http/error-handler.js';
import { admin, cliente, coordinador, tecnico } from '../support/usuarios-prueba.js';

const usuarios = { admin, coordinador, tecnico, cliente };
const authenticate: RequestHandler = (req, _res, next) => {
  const u = usuarios[(req.header('x-test-user') ?? '') as keyof typeof usuarios];
  if (u) req.auth = u;
  next();
};

const registro: RegistroAuditoriaVista = {
  id: 1, usuario_id: 1, usuario_nombre: 'Admin', usuario_email: 'admin@odin.ec', entidad: 'sesion', entidad_id: '1',
  accion: 'LOGIN', datos_antes: null, datos_despues: null, ip: '::1', fecha: new Date('2026-12-06T10:00:00Z'),
};

function appAuditoria() {
  const repo = { listar: vi.fn(async () => ({ data: [registro], total: 21 })), exportar: vi.fn(async () => [registro]) };
  const audit = { registrar: vi.fn(async () => {}) };
  const app = express();
  app.use('/api', auditoriaRoutes(new AuditoriaService(repo, audit, 'America/Guayaquil'), authenticate));
  app.use(errorHandler);
  return { app, repo, audit };
}

describe('GET /api/auditoria', () => {
  it('lista con paginación y traduce los filtros del contrato (usuario_id → usuarioId)', async () => {
    const { app, repo } = appAuditoria();
    const res = await request(app).get('/api/auditoria?page=2&limit=5&entidad=sesion&accion=LOGIN&usuario_id=1&desde=2026-12-01&hasta=2026-12-06').set('x-test-user', 'admin');
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 2, limit: 5, total: 21, totalPages: 5 });
    expect(res.body.data[0]).toMatchObject({ entidad: 'sesion', accion: 'LOGIN', usuario_nombre: 'Admin' });
    expect(repo.listar).toHaveBeenCalledWith(
      { entidad: 'sesion', accion: 'LOGIN', usuarioId: 1, desde: '2026-12-01', hasta: '2026-12-06', zonaHoraria: 'America/Guayaquil' }, 5, 5,
    );
  });

  it('usa página 1 y límite 10 por defecto', async () => {
    const { app, repo } = appAuditoria();
    await request(app).get('/api/auditoria').set('x-test-user', 'admin');
    expect(repo.listar).toHaveBeenCalledWith(expect.anything(), 10, 0);
  });

  it('401 sin sesión y 403 para cualquier rol distinto de ADMIN', async () => {
    const { app } = appAuditoria();
    expect((await request(app).get('/api/auditoria')).status).toBe(401);
    for (const rol of ['coordinador', 'tecnico', 'cliente']) {
      expect((await request(app).get('/api/auditoria').set('x-test-user', rol)).status).toBe(403);
    }
  });

  it('422 con fecha mal formada, usuario_id no numérico, límite excesivo o rango invertido', async () => {
    const { app } = appAuditoria();
    for (const q of ['desde=06-12-2026', 'usuario_id=abc', 'limit=101', 'desde=2026-12-02&hasta=2026-12-01']) {
      const res = await request(app).get(`/api/auditoria?${q}`).set('x-test-user', 'admin');
      expect(res.status, q).toBe(422);
      expect(res.body.error.code).toBe('VALIDACION');
    }
  });
});

describe('GET /api/auditoria/exportar', () => {
  it('descarga un .xlsx válido con cabeceras de adjunto y deja constancia en la auditoría', async () => {
    const { app, audit } = appAuditoria();
    const res = await request(app).get('/api/auditoria/exportar?entidad=sesion').set('x-test-user', 'admin').buffer(true).parse((r, cb) => {
      const trozos: Buffer[] = [];
      r.on('data', (t: Buffer) => trozos.push(t));
      r.on('end', () => cb(null, Buffer.concat(trozos)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="auditoria-\d{4}-\d{2}-\d{2}\.xlsx"$/);
    expect(res.headers['x-filas-exportadas']).toBe('1');
    expect(res.headers['x-exportacion-truncada']).toBe('false');

    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(res.body as ArrayBuffer);
    expect(libro.getWorksheet('Auditoría')!.rowCount).toBe(2);
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ entidad: 'auditoria', accion: 'EXPORTAR', usuarioId: 1 }));
  });

  it('403 para no administradores y 422 con rango invertido (sin generar archivo)', async () => {
    const { app, repo } = appAuditoria();
    expect((await request(app).get('/api/auditoria/exportar').set('x-test-user', 'coordinador')).status).toBe(403);
    const res = await request(app).get('/api/auditoria/exportar?desde=2026-12-02&hasta=2026-12-01').set('x-test-user', 'admin');
    expect(res.status).toBe(422);
    expect(repo.exportar).not.toHaveBeenCalled();
  });
});

function appDashboard() {
  const repo = {
    consultar: vi.fn(async () => ({
      porEstado: [{ codigo: 'REGISTRADA', nombre: 'Registrada', total: 2 }], porPrioridad: [], cargaPorTecnico: [{ nombre: 'C', activas: 1, maximo: 5, resueltas: 0 }],
      tiempos: [], aTiempo: 0, fueraDePlazo: 0, vencidas: 0, porVencer: 0, abiertas: 2, creadasPorDia: [], resueltasPorDia: [],
    })),
  };
  const service = new IndicadoresService(repo, { numero: async () => 25 }, { now: () => new Date('2026-12-06T15:00:00Z') }, 'America/Guayaquil');
  const app = express();
  app.use('/api', dashboardRoutes(service, authenticate));
  app.use(errorHandler);
  return { app, repo };
}

describe('GET /api/dashboard/indicadores', () => {
  it('devuelve la estructura del contrato con el período por defecto de 30 días', async () => {
    const { app } = appDashboard();
    const res = await request(app).get('/api/dashboard/indicadores').set('x-test-user', 'admin');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(
      ['cargaPorTecnico', 'cumplimiento', 'evolucion', 'filtros', 'porEstado', 'porPrioridad', 'resumen', 'tiempoResolucion', 'vencimientos'],
    );
    expect(res.body.filtros).toMatchObject({ desde: '2026-11-07', hasta: '2026-12-06' });
    expect(res.body.evolucion).toHaveLength(30);
    expect(res.body.resumen).toMatchObject({ total: 2, abiertas: 2 });
    expect(res.body.cumplimiento.porcentaje).toBeNull();
  });

  it('traduce los filtros del contrato y respeta el alcance por rol', async () => {
    const { app, repo } = appDashboard();
    await request(app).get('/api/dashboard/indicadores?cliente_id=99&tecnico_id=5&categoria_id=2&prioridad_id=3').set('x-test-user', 'coordinador');
    expect(repo.consultar).toHaveBeenLastCalledWith(expect.objectContaining({ clienteId: 99, tecnicoId: 5, categoriaId: 2, prioridadId: 3 }));
    await request(app).get('/api/dashboard/indicadores?cliente_id=99').set('x-test-user', 'cliente');
    expect(repo.consultar).toHaveBeenLastCalledWith(expect.objectContaining({ clienteId: 7, tecnicoId: undefined }));
    const t = await request(app).get('/api/dashboard/indicadores').set('x-test-user', 'tecnico');
    expect(repo.consultar).toHaveBeenLastCalledWith(expect.objectContaining({ tecnicoId: 4 }));
    expect(t.body.cargaPorTecnico).toEqual([]);
  });

  it('401 sin sesión; 422 con fechas inválidas o rango invertido', async () => {
    const { app } = appDashboard();
    expect((await request(app).get('/api/dashboard/indicadores')).status).toBe(401);
    for (const q of ['desde=ayer', 'cliente_id=0', 'desde=2026-12-05&hasta=2026-12-01']) {
      expect((await request(app).get(`/api/dashboard/indicadores?${q}`).set('x-test-user', 'admin')).status, q).toBe(422);
    }
  });
});

function appNotificaciones() {
  const repo = {
    listar: vi.fn(async () => ({ data: [], total: 12, noLeidas: 3 })),
    marcarLeida: vi.fn(async (id: number) => id === 5),
    marcarTodas: vi.fn(async () => 3),
    crear: vi.fn(async () => {}),
    destinatarios: vi.fn(),
  };
  const app = express();
  app.use('/api', notificacionRoutes(new NotificacionService(repo), authenticate));
  app.use(errorHandler);
  return { app, repo };
}

describe('rutas de notificaciones', () => {
  it('GET lista solo las del usuario autenticado y trae el contador noLeidas', async () => {
    const { app, repo } = appNotificaciones();
    const res = await request(app).get('/api/notificaciones?limit=1&no_leidas=true').set('x-test-user', 'cliente');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ noLeidas: 3, meta: { total: 12, limit: 1 } });
    expect(repo.listar).toHaveBeenCalledWith(30, true, 1, 0);
  });

  it('GET: no_leidas ausente significa todas; valor inválido es 422', async () => {
    const { app, repo } = appNotificaciones();
    await request(app).get('/api/notificaciones').set('x-test-user', 'tecnico');
    expect(repo.listar).toHaveBeenCalledWith(11, false, 10, 0);
    expect((await request(app).get('/api/notificaciones?no_leidas=si').set('x-test-user', 'tecnico')).status).toBe(422);
  });

  it('PATCH /:id/leida responde 204; 404 si no existe o es ajena; 422 con id inválido', async () => {
    const { app } = appNotificaciones();
    expect((await request(app).patch('/api/notificaciones/5/leida').set('x-test-user', 'cliente')).status).toBe(204);
    expect((await request(app).patch('/api/notificaciones/6/leida').set('x-test-user', 'cliente')).status).toBe(404);
    expect((await request(app).patch('/api/notificaciones/abc/leida').set('x-test-user', 'cliente')).status).toBe(422);
  });

  it('PATCH /leer-todas no se confunde con /:id y devuelve cuántas marcó', async () => {
    const { app, repo } = appNotificaciones();
    const res = await request(app).patch('/api/notificaciones/leer-todas').set('x-test-user', 'admin');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ marcadas: 3 });
    expect(repo.marcarTodas).toHaveBeenCalledWith(1);
  });

  it('todas las rutas exigen sesión (401)', async () => {
    const { app } = appNotificaciones();
    expect((await request(app).get('/api/notificaciones')).status).toBe(401);
    expect((await request(app).patch('/api/notificaciones/leer-todas')).status).toBe(401);
    expect((await request(app).patch('/api/notificaciones/5/leida')).status).toBe(401);
  });
});
