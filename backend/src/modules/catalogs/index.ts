import type { RequestHandler, Router } from 'express';
import type { AuditLogger } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { CatalogoService } from './application/catalogo.service.js';
import type { CatalogoRepository } from './domain/catalogo.types.js';
import { PgCatalogoRepository } from './infrastructure/pg-catalogo.repository.js';
import { catalogoRoutes } from './presentation/catalogo.routes.js';

export interface CatalogsModule {
  repo: CatalogoRepository;
  service: CatalogoService;
  routes(authenticate: RequestHandler): Router;
}

export function createCatalogsModule(db: Database, audit: AuditLogger): CatalogsModule {
  const repo = new PgCatalogoRepository(db);
  const service = new CatalogoService(repo, audit, db);
  return { repo, service, routes: (authenticate) => catalogoRoutes(service, authenticate) };
}

export type { Categoria, Especialidad, Estado, Prioridad } from './domain/catalogo.types.js';
