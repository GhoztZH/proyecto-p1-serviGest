import path from 'node:path';
import type { Router } from 'express';
import { loadConfig, type AppConfig } from './shared/config/env.js';
import { createAuditModule, type AuditModule } from './modules/audit/index.js';
import { createDashboardModule, type DashboardModule } from './modules/dashboard/index.js';
import { createNotificationsModule, type NotificationsModule } from './modules/notifications/index.js';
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
  audit: AuditModule;
  notifications: NotificationsModule;
  dashboard: DashboardModule;
  routers: Router[];
}

export function createContainer(): AppContainer {
  const config = loadConfig();
  const db = new PgDatabase(pool);
  const hasher = new Argon2Hasher();
  const zonaHoraria = process.env.TIMEZONE ?? 'America/Guayaquil';
  const auditModule = createAuditModule(db, zonaHoraria);
  const audit = auditModule.logger;
  const notifications = createNotificationsModule(db);

  const users = createUsersModule(db, hasher, audit);
  const parameters = createParametersModule(db, audit);
  const auth = createAuthModule(db, config, users.repo, hasher, audit, parameters.service);
  const technicians = createTechniciansModule(db, audit, users.service);
  const clients = createClientsModule(db, audit, users.service);
  const catalogs = createCatalogsModule(db, audit);
  const requests = createRequestsModule({
    db,
    historial: new PgHistorialSolicitudes(db),
    eventos: notifications.eventos,
    parametros: parameters.service,
    uploadsDir: process.env.UPLOADS_DIR ?? path.resolve(process.cwd(), 'uploads'),
    zonaHoraria,
  });
  const dashboard = createDashboardModule(db, parameters.service, zonaHoraria);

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
    audit: auditModule,
    notifications,
    dashboard,
    routers: [
      auth.routes(),
      users.routes(auth.authenticate),
      requests.routes(auth.authenticate),
      technicians.routes(auth.authenticate),
      clients.routes(auth.authenticate),
      catalogs.routes(auth.authenticate),
      parameters.routes(auth.authenticate),
      auditModule.routes(auth.authenticate),
      notifications.routes(auth.authenticate),
      dashboard.routes(auth.authenticate),
    ],
  };
}
