import { Router, type RequestHandler } from 'express';
import { authOf, booleanoQuery, idParam, paginacionSchema, parse } from '../../../shared/http/http.js';
import type { NotificacionService } from '../application/notificacion.service.js';

const listadoSchema = paginacionSchema.extend({ no_leidas: booleanoQuery.optional() });

/** Notificaciones del usuario autenticado (cualquier rol); siempre se limitan a sus propios avisos. */
export function notificacionRoutes(service: NotificacionService, authenticate: RequestHandler): Router {
  const router = Router();

  router.get('/notificaciones', authenticate, async (req, res, next) => {
    try {
      const { page, limit, no_leidas } = parse(listadoSchema, req.query);
      res.json(await service.listar(authOf(req).id, no_leidas ?? false, { page, limit }));
    } catch (e) {
      next(e);
    }
  });

  // Se registra antes que `/notificaciones/:id/leida` por claridad; no hay colisión de rutas.
  router.patch('/notificaciones/leer-todas', authenticate, async (req, res, next) => {
    try {
      res.json(await service.marcarTodas(authOf(req).id));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/notificaciones/:id/leida', authenticate, async (req, res, next) => {
    try {
      await service.marcarLeida(idParam(req), authOf(req).id);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  return router;
}

