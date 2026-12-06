import path from 'node:path';
import type { Router } from 'express';
import { loadConfig, type AppConfig } from './shared/config/env.js';
import { noopAuditLogger } from './shared/application/ports.js';
import { pool } from './shared/db/connection.js';
import { PgDatabase, type Database } from './shared/db/database.js';
import { createAuthModule, Argon2Hasher, type AuthModule } from './modules/auth/index.js';
import { createCatalogsModule, type CatalogsModule } from './modules/catalogs/index.js';
import { createClientsModule, type ClientsModule } from './modules/clients/index.js';
import { createParametersModule, type ParametersModule } from './modules/parameters/index.js';
import { createRequestsModule, type RequestsModule } from './modules/requests/index.js';
import { PgHistorialSolicitudes } from './modules/requests/infrastructure/persistence/pg-historial.repository.js';
import { createTechniciansModule, type TechniciansModule } from './modules/technicians/index.js';
import { createUsersModule, type UsersModule } from './modules/users/index.js';

export interface AppContainer {
  config: AppConfig;
  db: Database;
  hasher: Argon2Hasher;
  auth: AuthModule;
  users: UsersModule;
  requests: RequestsModule;
  technicians: TechniciansModule;
  clients: ClientsModule;
  catalogs: CatalogsModule;
  parameters: ParametersModule;
  routers: Router[];
}

export function createContainer(): AppContainer {
  const config = loadConfig();
  const db = new PgDatabase(pool);
  const hasher = new Argon2Hasher();
  const audit = noopAuditLogger;

  const users = createUsersModule(db, hasher, audit);
  const auth = createAuthModule(db, config, users.repo, hasher, audit);
  const technicians = createTechniciansModule(db, audit, users.service);
  const clients = createClientsModule(db, audit, users.service);
  const catalogs = createCatalogsModule(db, audit);
  const parameters = createParametersModule(db, audit);
  const requests = createRequestsModule({
    db,
    historial: new PgHistorialSolicitudes(db),
    eventos: { publicar: async () => {} },
    parametros: parameters.service,
    uploadsDir: process.env.UPLOADS_DIR ?? path.resolve(process.cwd(), 'uploads'),
    zonaHoraria: process.env.TIMEZONE ?? 'America/Guayaquil',
  });

  return {
    config,
    db,
    hasher,
    auth,
    users,
    requests,
    technicians,
    clients,
    catalogs,
    parameters,
    routers: [
      auth.routes(),
      users.routes(auth.authenticate),
      requests.routes(auth.authenticate),
      technicians.routes(auth.authenticate),
      clients.routes(auth.authenticate),
      catalogs.routes(auth.authenticate),
      parameters.routes(auth.authenticate),
    ],
  };
}
