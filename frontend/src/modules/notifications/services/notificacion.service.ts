import { api } from '../../../shared/api/client.js';
import type { Pagina } from '../../../shared/types/api.js';

export interface Notificacion {
  id: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  solicitud_id: number | null;
  solicitud_codigo: string | null;
  leida: boolean;
  created_at: string;
}

export type PaginaNotificaciones = Pagina<Notificacion> & { noLeidas: number };

export const notificacionService = {
  listar: (page: number, soloNoLeidas: boolean) =>
    api
      .get<PaginaNotificaciones>('/notificaciones', { params: { page, limit: 10, ...(soloNoLeidas ? { no_leidas: 'true' } : {}) } })
      .then((r) => r.data),
  marcarLeida: (id: number) => api.patch(`/notificaciones/${id}/leida`).then(() => undefined),
  marcarTodas: () => api.patch('/notificaciones/leer-todas').then(() => undefined),
};
