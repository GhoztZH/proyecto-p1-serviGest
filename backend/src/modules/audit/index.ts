import type { RequestHandler, Router } from 'express';
import type { AuditLogger } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { AuditoriaService } from './application/auditoria.service.js';
import { PgAuditLogger, PgAuditoriaRepository } from './infrastructure/pg-auditoria.repository.js';
import { auditoriaRoutes } from './presentation/auditoria.routes.js';

export interface AuditModule {
  /** Escritor de la auditoría general; lo usan los demás módulos. */
  logger: AuditLogger;
  service: AuditoriaService;
  routes(authenticate: RequestHandler): Router;
}

export function createAuditModule(db: Database, zonaHoraria: string): AuditModule {
  const logger = new PgAuditLogger(db);
  const service = new AuditoriaService(new PgAuditoriaRepository(db), logger, zonaHoraria);
  return { logger, service, routes: (authenticate) => auditoriaRoutes(service, authenticate) };
}
