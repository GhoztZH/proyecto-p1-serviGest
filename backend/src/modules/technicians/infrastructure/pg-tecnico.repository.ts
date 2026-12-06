import type { Database } from '../../../shared/db/database.js';
import { ESTADOS_CARGA, sqlLista } from '../../../shared/domain/estados.js';
import type { FiltroTecnicos, Tecnico, TecnicoCambios, TecnicoRepository } from '../domain/tecnico.types.js';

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

/** Columnas de la tabla tecnicos que se pueden actualizar. */
const COLUMNAS: (keyof Omit<TecnicoCambios, 'nombre' | 'email' | 'especialidades'>)[] = [
  'cedula',
  'telefono',
  'disponible',
  'max_solicitudes_activas',
  'activo',
];

export class PgTecnicoRepository implements TecnicoRepository {
  constructor(private readonly db: Database) {}

  buscarPorId(id: number): Promise<Tecnico | undefined> {
    return this.db.one<Tecnico>(`${FICHA} WHERE t.id = $1`, [id]);
  }

  async cambiarDisponibilidad(id: number, disponible: boolean): Promise<void> {
    await this.db.execute(`UPDATE tecnicos SET disponible = $2 WHERE id = $1`, [id, disponible]);
  }

  async listar(filtro: FiltroTecnicos): Promise<{ filas: Tecnico[]; total: number }> {
    const condiciones: string[] = [];
    const params: unknown[] = [];
    if (filtro.q) {
      params.push(`%${filtro.q}%`);
      condiciones.push(`(u.nombre ILIKE $${params.length} OR u.email ILIKE $${params.length} OR t.cedula ILIKE $${params.length})`);
    }
    if (filtro.especialidad_id !== undefined) {
      params.push(filtro.especialidad_id);
      condiciones.push(`EXISTS (SELECT 1 FROM tecnico_especialidades te WHERE te.tecnico_id = t.id AND te.especialidad_id = $${params.length})`);
    }
    if (filtro.disponible !== undefined) {
      params.push(filtro.disponible);
      condiciones.push(`t.disponible = $${params.length}`);
    }
    if (filtro.activo !== undefined) {
      params.push(filtro.activo);
      condiciones.push(`t.activo = $${params.length}`);
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const total = await this.db.one<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM tecnicos t JOIN usuarios u ON u.id = t.usuario_id ${where}`,
      params,
    );
    const filas = await this.db.query<Tecnico>(
      `${FICHA} ${where} ORDER BY t.activo DESC, u.nombre LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, filtro.limit, filtro.offset],
    );
    return { filas, total: total?.total ?? 0 };
  }

  async existeCedula(cedula: string, exceptoId?: number): Promise<boolean> {
    const fila = await this.db.one(`SELECT 1 FROM tecnicos WHERE cedula = $1 AND id <> $2`, [cedula, exceptoId ?? 0]);
    return fila !== undefined;
  }

  async especialidadesValidas(ids: number[]): Promise<boolean> {
    const unicos = [...new Set(ids)];
    const fila = await this.db.one<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM especialidades WHERE activo AND id = ANY($1::int[])`,
      [unicos],
    );
    return (fila?.total ?? 0) === unicos.length;
  }

  async crear(datos: { usuarioId: number; cedula: string; telefono: string | null; maxSolicitudesActivas: number }): Promise<number> {
    const fila = await this.db.one<{ id: number }>(
      `INSERT INTO tecnicos (usuario_id, cedula, telefono, max_solicitudes_activas)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [datos.usuarioId, datos.cedula, datos.telefono, datos.maxSolicitudesActivas],
    );
    return fila!.id;
  }

  async actualizar(id: number, cambios: Omit<TecnicoCambios, 'nombre' | 'email' | 'especialidades'>): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [id];
    for (const columna of COLUMNAS) {
      if (cambios[columna] === undefined) continue;
      params.push(cambios[columna]);
      sets.push(`${columna} = $${params.length}`);
    }
    if (sets.length === 0) return;
    await this.db.execute(`UPDATE tecnicos SET ${sets.join(', ')} WHERE id = $1`, params);
  }

  async reemplazarEspecialidades(id: number, especialidades: number[]): Promise<void> {
    await this.db.execute(`DELETE FROM tecnico_especialidades WHERE tecnico_id = $1`, [id]);
    await this.db.execute(
      `INSERT INTO tecnico_especialidades (tecnico_id, especialidad_id)
       SELECT $1, UNNEST($2::int[]) ON CONFLICT DO NOTHING`,
      [id, [...new Set(especialidades)]],
    );
  }

  async tieneAsignaciones(id: number): Promise<boolean> {
    const fila = await this.db.one(
      `SELECT 1 FROM asignaciones WHERE tecnico_id = $1
       UNION ALL SELECT 1 FROM solicitudes WHERE tecnico_id = $1 LIMIT 1`,
      [id],
    );
    return fila !== undefined;
  }

  async eliminar(id: number): Promise<void> {
    await this.db.execute(`DELETE FROM tecnico_especialidades WHERE tecnico_id = $1`, [id]);
    await this.db.execute(`DELETE FROM tecnicos WHERE id = $1`, [id]);
  }
}
