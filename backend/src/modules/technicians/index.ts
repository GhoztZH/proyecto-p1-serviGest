import type { RequestHandler, Router } from 'express';
import type { AuditLogger, CuentasUsuario } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { TecnicoService } from './application/tecnico.service.js';
import type { TecnicoRepository } from './domain/tecnico.types.js';
import { PgTecnicoRepository } from './infrastructure/pg-tecnico.repository.js';
import { tecnicoRoutes } from './presentation/tecnico.routes.js';

export interface TechniciansModule {
  repo: TecnicoRepository;
  service: TecnicoService;
  routes(authenticate: RequestHandler): Router;
}

export function createTechniciansModule(db: Database, audit: AuditLogger, cuentas: CuentasUsuario): TechniciansModule {
  const repo = new PgTecnicoRepository(db);
  const service = new TecnicoService(repo, audit, db, cuentas);
  return { repo, service, routes: (authenticate) => tecnicoRoutes(service, authenticate) };
}

export type { Tecnico, TecnicoRepository, EspecialidadResumen, TecnicoNuevo, TecnicoCambios } from './domain/tecnico.types.js';
