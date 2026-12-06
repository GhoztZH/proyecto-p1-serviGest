import type { RequestHandler, Router } from 'express';
import type { AuditLogger, CuentasUsuario } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { ClienteService } from './application/cliente.service.js';
import type { ClienteRepository } from './domain/cliente.types.js';
import { PgClienteRepository } from './infrastructure/pg-cliente.repository.js';
import { clienteRoutes } from './presentation/cliente.routes.js';

export interface ClientsModule {
  repo: ClienteRepository;
  service: ClienteService;
  routes(authenticate: RequestHandler): Router;
}

export function createClientsModule(db: Database, audit: AuditLogger, cuentas: CuentasUsuario): ClientsModule {
  const repo = new PgClienteRepository(db);
  const service = new ClienteService(repo, audit, db, cuentas);
  return { repo, service, routes: (authenticate) => clienteRoutes(service, authenticate) };
}

export type { Cliente, ClienteConSedes, ClienteRepository, Sede } from './domain/cliente.types.js';
