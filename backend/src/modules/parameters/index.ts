import type { RequestHandler, Router } from 'express';
import type { AuditLogger } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { ParametroService } from './application/parametro.service.js';
import type { ParametroRepository } from './domain/parametro.types.js';
import { PgParametroRepository } from './infrastructure/pg-parametro.repository.js';
import { parametroRoutes } from './presentation/parametro.routes.js';

export interface ParametersModule {
  repo: ParametroRepository;
  service: ParametroService;
  routes(authenticate: RequestHandler): Router;
}

export function createParametersModule(db: Database, audit: AuditLogger): ParametersModule {
  const repo = new PgParametroRepository(db);
  const service = new ParametroService(repo, audit, db);
  return { repo, service, routes: (authenticate) => parametroRoutes(service, authenticate) };
}

export type { Parametro } from './domain/parametro.types.js';
