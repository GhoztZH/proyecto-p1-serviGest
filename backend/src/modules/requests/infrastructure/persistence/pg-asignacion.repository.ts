import type { Database } from '../../../../shared/db/database.js';
import { ESTADOS_CARGA, sqlLista } from '../../../../shared/domain/estados.js';
import type {
  AsignacionRepository,
  AsignacionVista,
  TecnicoAsignacionInfo,
  TecnicoAsignacionReader,
} from '../../domain/interfaces/solicitud.repository.js';

export class PgAsignacionRepository implements AsignacionRepository {
  constructor(private readonly db: Database) {}

  listarPorSolicitud(solicitudId: number): Promise<AsignacionVista[]> {
    return this.db.query<AsignacionVista>(
      `SELECT a.id, a.tecnico_id, ut.nombre AS tecnico_nombre, ua.nombre AS asignado_por_nombre,
              a.motivo, a.activa, a.fecha_asignacion, a.fecha_fin
         FROM asignaciones a
         JOIN tecnicos t ON t.id = a.tecnico_id
         JOIN usuarios ut ON ut.id = t.usuario_id
         JOIN usuarios ua ON ua.id = a.asignado_por
        WHERE a.solicitud_id = $1
        ORDER BY a.fecha_asignacion DESC, a.id DESC`,
      [solicitudId],
    );
  }

  async cerrarActiva(solicitudId: number, fechaFin: Date): Promise<void> {
    await this.db.execute(
      `UPDATE asignaciones
          SET activa = FALSE, fecha_fin = $2
        WHERE solicitud_id = $1 AND activa = TRUE`,
      [solicitudId, fechaFin],
    );
  }

  async crear(d: {
    solicitudId: number;
    tecnicoId: number;
    asignadoPor: number;
    motivo: string | null;
    fechaAsignacion: Date;
  }): Promise<number> {
    const fila = await this.db.one<{ id: number }>(
      `INSERT INTO asignaciones (solicitud_id, tecnico_id, asignado_por, motivo, activa, fecha_asignacion)
       VALUES ($1, $2, $3, $4, TRUE, $5)
       RETURNING id`,
      [d.solicitudId, d.tecnicoId, d.asignadoPor, d.motivo, d.fechaAsignacion],
    );
    return fila!.id;
  }
}

/**
 * Adaptador de lectura de técnicos para asignación.
 * ⚠️  DEPENDENCIA_INT2: Consulta las tablas `tecnicos` y `tecnico_especialidades`
 * directamente hasta que el módulo `technicians` (Integrante 2) exponga su repositorio.
 */
export class PgTecnicoAsignacionReader implements TecnicoAsignacionReader {
  constructor(private readonly db: Database) {}

  async buscarParaAsignacion(tecnicoId: number): Promise<TecnicoAsignacionInfo | undefined> {
    return this.db.one<TecnicoAsignacionInfo>(
      `SELECT t.id, u.nombre, t.activo, t.disponible, t.max_solicitudes_activas,
              COALESCE((
                SELECT COUNT(*)::int
                  FROM solicitudes s
                  JOIN estados e ON e.id = s.estado_id
                 WHERE s.tecnico_id = t.id AND e.codigo IN (${sqlLista(ESTADOS_CARGA)})
              ), 0) AS carga_actual,
              COALESCE((
                SELECT ARRAY_AGG(te.especialidad_id)::int[]
                  FROM tecnico_especialidades te
                 WHERE te.tecnico_id = t.id
              ), '{}'::int[]) AS especialidades
         FROM tecnicos t
         JOIN usuarios u ON u.id = t.usuario_id
        WHERE t.id = $1`,
      [tecnicoId],
    );
  }

  async listarPorEspecialidad(especialidadId: number): Promise<TecnicoAsignacionInfo[]> {
    return this.db.query<TecnicoAsignacionInfo>(
      `SELECT t.id, u.nombre, t.activo, t.disponible, t.max_solicitudes_activas,
              COALESCE((
                SELECT COUNT(*)::int
                  FROM solicitudes s
                  JOIN estados e ON e.id = s.estado_id
                 WHERE s.tecnico_id = t.id AND e.codigo IN (${sqlLista(ESTADOS_CARGA)})
              ), 0) AS carga_actual,
              COALESCE((
                SELECT ARRAY_AGG(te.especialidad_id)::int[]
                  FROM tecnico_especialidades te
                 WHERE te.tecnico_id = t.id
              ), '{}'::int[]) AS especialidades
         FROM tecnicos t
         JOIN usuarios u ON u.id = t.usuario_id
         JOIN tecnico_especialidades tef ON tef.tecnico_id = t.id AND tef.especialidad_id = $1
        WHERE t.activo = TRUE
        ORDER BY carga_actual ASC, u.nombre ASC`,
      [especialidadId],
    );
  }
}
