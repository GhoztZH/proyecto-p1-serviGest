import type { Database } from '../../../shared/db/database.js';
import { ESTADOS_CARGA, sqlLista } from '../../../shared/domain/estados.js';
import type { Tecnico, TecnicoRepository } from '../domain/tecnico.types.js';

const FICHA = `
  SELECT t.id, t.usuario_id, u.nombre, u.email, t.cedula, t.telefono, t.disponible,
         t.max_solicitudes_activas, t.activo, t.created_at, t.updated_at,
         COALESCE((
           SELECT COUNT(*)::int
             FROM solicitudes s
             JOIN estados e ON e.id = s.estado_id
            WHERE s.tecnico_id = t.id AND e.codigo IN (${sqlLista(ESTADOS_CARGA)})
         ), 0) AS carga_actual,
         COALESCE((
           SELECT json_agg(json_build_object('id', es.id, 'nombre', es.nombre) ORDER BY es.nombre)
             FROM tecnico_especialidades te
             JOIN especialidades es ON es.id = te.especialidad_id
            WHERE te.tecnico_id = t.id
         ), '[]'::json) AS especialidades
    FROM tecnicos t
    JOIN usuarios u ON u.id = t.usuario_id`;

export class PgTecnicoRepository implements TecnicoRepository {
  constructor(private readonly db: Database) {}

  buscarPorId(id: number): Promise<Tecnico | undefined> {
    return this.db.one<Tecnico>(`${FICHA} WHERE t.id = $1`, [id]);
  }

  async cambiarDisponibilidad(id: number, disponible: boolean): Promise<void> {
    await this.db.execute(`UPDATE tecnicos SET disponible = $2 WHERE id = $1`, [id, disponible]);
  }
}
