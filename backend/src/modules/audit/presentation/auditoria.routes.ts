import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { authOf, clientIp, paginacionSchema, parse, requireRoles } from '../../../shared/http/http.js';
import type { AuditoriaService, FiltroEntrada } from '../application/auditoria.service.js';
import { generarLibroAuditoria } from '../application/exportacion-excel.js';

const fecha = z.string({ error: 'Debe ser una fecha' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Use el formato AAAA-MM-DD');
const texto = z.string().trim().min(1).max(50);

const filtroSchema = z.object({
  entidad: texto.optional(),
  accion: texto.optional(),
  usuario_id: z.coerce.number({ error: 'Debe ser un número' }).int().min(1).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});
const listadoSchema = paginacionSchema.extend(filtroSchema.shape);

const aFiltro = (q: z.infer<typeof filtroSchema>): FiltroEntrada => ({
  entidad: q.entidad,
  accion: q.accion,
  usuarioId: q.usuario_id,
  desde: q.desde,
  hasta: q.hasta,
});

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Rutas de auditoría (solo ADMIN). `/auditoria/exportar` descarga el Excel con los mismos filtros. */
export function auditoriaRoutes(service: AuditoriaService, authenticate: RequestHandler): Router {
  const router = Router();

  router.get('/auditoria', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const { page, limit, ...resto } = parse(listadoSchema, req.query);
      res.json(await service.listar(aFiltro(resto), { page, limit }));
    } catch (e) {
      next(e);
    }
  });

  router.get('/auditoria/exportar', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const filtro = aFiltro(parse(filtroSchema, req.query));
      const { registros, truncado } = await service.paraExportar(filtro, authOf(req), clientIp(req));
      const libro = await generarLibroAuditoria(registros);
      const nombre = `auditoria-${new Date().toISOString().slice(0, 10)}.xlsx`;
      res.setHeader('Content-Type', XLSX);
      res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
      res.setHeader('X-Filas-Exportadas', String(registros.length));
      res.setHeader('X-Exportacion-Truncada', String(truncado));
      res.send(libro);
    } catch (e) {
      next(e);
    }
  });

  return router;
}
