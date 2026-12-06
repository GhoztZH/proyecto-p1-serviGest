import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { authOf, booleanoQuery, clientIp, enteroPositivo, idParam, parse, requireRoles, textoOpcional, textoRequerido } from '../../../shared/http/http.js';
import type { CatalogoService } from '../application/catalogo.service.js';

const filtroActivoSchema = z.object({ activo: booleanoQuery.optional() });
const filtroCategoriasSchema = filtroActivoSchema.extend({
  especialidad_id: z.coerce.number({ error: 'Debe ser un número' }).int().min(1).optional(),
});

const algunCampo = { message: 'Indique al menos un campo a actualizar' };
const activoSchema = z.boolean({ error: 'Debe ser verdadero o falso' }).optional();
const especialidadIdSchema = z.number({ error: 'La especialidad es obligatoria' }).int().min(1, 'La especialidad es obligatoria');

const especialidadNuevaSchema = z.object({
  nombre: textoRequerido('El nombre', 2, 80),
  descripcion: textoOpcional(255),
});
const especialidadCambiosSchema = z
  .object({ nombre: textoRequerido('El nombre', 2, 80).optional(), descripcion: textoOpcional(255), activo: activoSchema })
  .refine((v) => Object.values(v).some((x) => x !== undefined), algunCampo);

const categoriaNuevaSchema = especialidadNuevaSchema.extend({ especialidad_id: especialidadIdSchema });
const categoriaCambiosSchema = z
  .object({
    nombre: textoRequerido('El nombre', 2, 80).optional(),
    descripcion: textoOpcional(255),
    especialidad_id: especialidadIdSchema.optional(),
    activo: activoSchema,
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), algunCampo);

const prioridadCambiosSchema = z
  .object({
    nombre: textoRequerido('El nombre', 2, 40).optional(),
    horas_plazo: enteroPositivo('El plazo').max(720, 'Máximo 720 horas').optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), algunCampo);

/**
 * Catálogos (contrato OpenAPI, etiqueta Catálogos). Lectura para cualquier sesión; escritura solo ADMIN.
 * `/catalogos/categorias` y `/catalogos/prioridades` son alias de lectura que ya consume el módulo de solicitudes.
 */
export function catalogoRoutes(service: CatalogoService, authenticate: RequestHandler): Router {
  const router = Router();
  const admin = [authenticate, requireRoles('ADMIN')];
  const ctx = (req: Parameters<RequestHandler>[0]) => ({ actor: authOf(req), ip: clientIp(req) });

  const listarCategorias: RequestHandler = async (req, res, next) => {
    try {
      res.json({ data: await service.listarCategorias(parse(filtroCategoriasSchema, req.query)) });
    } catch (e) {
      next(e);
    }
  };
  const listarPrioridades: RequestHandler = async (_req, res, next) => {
    try {
      res.json({ data: await service.listarPrioridades() });
    } catch (e) {
      next(e);
    }
  };

  router.get('/especialidades', authenticate, async (req, res, next) => {
    try {
      res.json({ data: await service.listarEspecialidades(parse(filtroActivoSchema, req.query).activo) });
    } catch (e) {
      next(e);
    }
  });
  router.post('/especialidades', ...admin, async (req, res, next) => {
    try {
      res.status(201).json(await service.crearEspecialidad(parse(especialidadNuevaSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });
  router.put('/especialidades/:id', ...admin, async (req, res, next) => {
    try {
      res.json(await service.actualizarEspecialidad(idParam(req), parse(especialidadCambiosSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });
  router.delete('/especialidades/:id', ...admin, async (req, res, next) => {
    try {
      await service.eliminarEspecialidad(idParam(req), ctx(req));
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  router.get('/categorias', authenticate, listarCategorias);
  router.get('/catalogos/categorias', authenticate, listarCategorias);
  router.post('/categorias', ...admin, async (req, res, next) => {
    try {
      res.status(201).json(await service.crearCategoria(parse(categoriaNuevaSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });
  router.put('/categorias/:id', ...admin, async (req, res, next) => {
    try {
      res.json(await service.actualizarCategoria(idParam(req), parse(categoriaCambiosSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });
  router.delete('/categorias/:id', ...admin, async (req, res, next) => {
    try {
      await service.eliminarCategoria(idParam(req), ctx(req));
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  router.get('/prioridades', authenticate, listarPrioridades);
  router.get('/catalogos/prioridades', authenticate, listarPrioridades);
  router.put('/prioridades/:id', ...admin, async (req, res, next) => {
    try {
      res.json(await service.actualizarPrioridad(idParam(req), parse(prioridadCambiosSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });

  router.get('/estados', authenticate, async (_req, res, next) => {
    try {
      res.json({ data: await service.listarEstados() });
    } catch (e) {
      next(e);
    }
  });

  return router;
}
