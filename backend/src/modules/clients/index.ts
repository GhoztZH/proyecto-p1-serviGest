import type { RequestHandler, Router } from 'express';
import type { AuditLogger, CuentasUsuario } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { ClientService } from './application/client.service.js';
import type { ClientRepository } from './domain/client.types.js';
import { PgClientRepository } from './infrastructure/pg-client.repository.js';
import { clientRoutes } from './presentation/client.routes.js';

export interface ClientsModule {
  repo: ClientRepository;
  service: ClientService;
  routes(authenticate: RequestHandler): Router;
}

export function createClientsModule(
  db: Database,
  cuentas: CuentasUsuario,
  audit: AuditLogger,
): ClientsModule {
  const repo = new PgClientRepository(db);
  const service = new ClientService(repo, cuentas, audit, db);
  return {
    repo,
    service,
    routes: (authenticate) => clientRoutes(service, authenticate),
  };
}

export type {
  Cliente,
  ClienteActualizar,
  ClienteDetalle,
  ClienteListado,
  ClienteNuevo,
  ClientRepository,
  Sede,
  SedeActualizar,
  SedeNueva,
} from './domain/client.types.js';
