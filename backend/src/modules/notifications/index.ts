import type { RequestHandler, Router } from 'express';
import type { EventosSolicitud } from '../../shared/application/ports.js';
import type { Database } from '../../shared/db/database.js';
import { NotificacionService, NotificadorSolicitudes } from './application/notificacion.service.js';
import { PgNotificacionRepository } from './infrastructure/pg-notificacion.repository.js';
import { notificacionRoutes } from './presentation/notificacion.routes.js';

export interface NotificationsModule {
  service: NotificacionService;
  /** Consumidor de eventos de solicitudes: se entrega al módulo `requests`. */
  eventos: EventosSolicitud;
  routes(authenticate: RequestHandler): Router;
}

export function createNotificationsModule(db: Database): NotificationsModule {
  const repo = new PgNotificacionRepository(db);
  const service = new NotificacionService(repo);
  return { service, eventos: new NotificadorSolicitudes(repo, db), routes: (authenticate) => notificacionRoutes(service, authenticate) };
}
