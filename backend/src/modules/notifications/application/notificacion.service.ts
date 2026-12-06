import { pagina, offsetDe, type Pagina, type Paginacion } from '../../../shared/application/pagination.js';
import type { EventoSolicitud, EventosSolicitud } from '../../../shared/application/ports.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { NotFoundError } from '../../../shared/domain/errors.js';
import type { NotificacionRepository, NotificacionVista } from '../domain/notificacion.types.js';
import { construirNotificaciones } from './reglas-notificacion.js';

export class NotificacionService {
  constructor(private readonly repo: NotificacionRepository) {}

  /** La página incluye `noLeidas` (total sin leer del usuario), que alimenta el contador de la campana. */
  async listar(usuarioId: number, soloNoLeidas: boolean, p: Paginacion): Promise<Pagina<NotificacionVista> & { noLeidas: number }> {
    const { data, total, noLeidas } = await this.repo.listar(usuarioId, soloNoLeidas, p.limit, offsetDe(p));
    return { ...pagina(data, total, p), noLeidas };
  }

  async marcarLeida(id: number, usuarioId: number): Promise<void> {
    if (!(await this.repo.marcarLeida(id, usuarioId))) throw new NotFoundError('Notificación');
  }

  async marcarTodas(usuarioId: number): Promise<{ marcadas: number }> {
    return { marcadas: await this.repo.marcarTodas(usuarioId) };
  }
}

/**
 * Consume los eventos de solicitudes y genera las notificaciones.
 * Se ejecuta tras confirmar la transacción: si el aviso falla, la operación de negocio ya quedó guardada.
 */
export class NotificadorSolicitudes implements EventosSolicitud {
  constructor(
    private readonly repo: NotificacionRepository,
    private readonly uow: Pick<UnitOfWork, 'afterCommit'>,
  ) {}

  async publicar(evento: EventoSolicitud): Promise<void> {
    this.uow.afterCommit(async () => {
      const dest = await this.repo.destinatarios(evento.solicitud, evento.tecnicoAnteriorId ?? null);
      const items = construirNotificaciones(evento, dest);
      if (items.length) await this.repo.crear(items);
    });
  }
}
