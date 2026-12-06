import type { Database } from '../../../shared/db/database.js';
import type { Destinatarios, NotificacionNueva, NotificacionRepository, NotificacionVista } from '../domain/notificacion.types.js';

export class PgNotificacionRepository implements NotificacionRepository {
  constructor(private readonly db: Database) {}

  async listar(usuarioId: number, soloNoLeidas: boolean, limit: number, offset: number) {
    const filtro = soloNoLeidas ? 'AND n.leida = FALSE' : '';
    const conteo = await this.db.one<{ total: number; no_leidas: number }>(
      `SELECT COUNT(*) FILTER (WHERE $2::boolean = FALSE OR leida = FALSE)::int AS total,
              COUNT(*) FILTER (WHERE leida = FALSE)::int AS no_leidas
         FROM notificaciones WHERE usuario_id = $1`,
      [usuarioId, soloNoLeidas],
    );
    const data = await this.db.query<NotificacionVista>(
      `SELECT n.id, n.tipo, n.titulo, n.mensaje, n.solicitud_id, s.codigo AS solicitud_codigo, n.leida, n.created_at
         FROM notificaciones n LEFT JOIN solicitudes s ON s.id = n.solicitud_id
        WHERE n.usuario_id = $1 ${filtro}
        ORDER BY n.created_at DESC, n.id DESC LIMIT $2 OFFSET $3`,
      [usuarioId, limit, offset],
    );
    return { data, total: conteo?.total ?? 0, noLeidas: conteo?.no_leidas ?? 0 };
  }

  async marcarLeida(id: number, usuarioId: number): Promise<boolean> {
    const filas = await this.db.query<{ id: number }>(
      'UPDATE notificaciones SET leida = TRUE WHERE id = $1 AND usuario_id = $2 RETURNING id',
      [id, usuarioId],
    );
    return filas.length > 0;
  }

  async marcarTodas(usuarioId: number): Promise<number> {
    const filas = await this.db.query<{ id: number }>(
      'UPDATE notificaciones SET leida = TRUE WHERE usuario_id = $1 AND leida = FALSE RETURNING id',
      [usuarioId],
    );
    return filas.length;
  }

  async crear(items: NotificacionNueva[]): Promise<void> {
    for (const n of items) {
      await this.db.execute(
        'INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, solicitud_id) VALUES ($1, $2, $3, $4, $5)',
        [n.usuarioId, n.tipo, n.titulo.slice(0, 150), n.mensaje.slice(0, 500), n.solicitudId],
      );
    }
  }

  async destinatarios(solicitud: { clienteId: number; tecnicoId: number | null }, tecnicoAnteriorId: number | null): Promise<Destinatarios> {
    const gestion = await this.db.query<{ id: number }>(
      `SELECT u.id FROM usuarios u JOIN roles r ON r.id = u.rol_id
        WHERE r.codigo IN ('ADMIN', 'COORDINADOR') AND u.activo`,
    );
    const cliente = await this.db.one<{ usuario_id: number | null }>('SELECT usuario_id FROM clientes WHERE id = $1', [solicitud.clienteId]);
    const usuarioTecnico = async (id: number | null): Promise<number | null> =>
      id === null ? null : ((await this.db.one<{ usuario_id: number }>('SELECT usuario_id FROM tecnicos WHERE id = $1', [id]))?.usuario_id ?? null);
    return {
      gestion: gestion.map((g) => g.id),
      cliente: cliente?.usuario_id ?? null,
      tecnico: await usuarioTecnico(solicitud.tecnicoId),
      tecnicoAnterior: await usuarioTecnico(tecnicoAnteriorId),
    };
  }
}
