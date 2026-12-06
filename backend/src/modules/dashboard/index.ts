import type { RequestHandler, Router } from 'express';
import { systemClock, type Clock, type ParametrosOperativos } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { IndicadoresService } from './application/indicadores.service.js';
import { PgIndicadoresRepository } from './infrastructure/pg-indicadores.repository.js';
import { dashboardRoutes } from './presentation/dashboard.routes.js';

export interface DashboardModule {
  service: IndicadoresService;
  routes(authenticate: RequestHandler): Router;
}

export function createDashboardModule(db: Database, parametros: ParametrosOperativos, zonaHoraria: string, clock: Clock = systemClock): DashboardModule {
  const service = new IndicadoresService(new PgIndicadoresRepository(db), parametros, clock, zonaHoraria);
  return { service, routes: (authenticate) => dashboardRoutes(service, authenticate) };
}
