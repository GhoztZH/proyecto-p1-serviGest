import type { AuditLogger, RegistroAuditoria } from '../../../shared/application/ports.js';
import type { Database } from '../../../shared/db/database.js';
import type { AuditoriaRepository, FiltroAuditoria, RegistroAuditoriaVista } from '../domain/auditoria.types.js';

const COLUMNAS = `a.id, a.usuario_id, u.nombre AS usuario_nombre, u.email AS usuario_email, a.entidad, a.entidad_id,
  a.accion, a.datos_antes, a.datos_despues, a.ip, a.fecha`;

/** Construye el WHERE parametrizado; nunca interpola valores del usuario en el SQL. */
export function condicionesAuditoria(f: FiltroAuditoria): { where: string; params: unknown[] } {
  const params: unknown[] = [];
  const condiciones: string[] = [];
  const param = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (f.entidad) condiciones.push(`a.entidad = ${param(f.entidad)}`);
  if (f.accion) condiciones.push(`a.accion = ${param(f.accion)}`);
  if (f.usuarioId !== undefined) condiciones.push(`a.usuario_id = ${param(f.usuarioId)}`);
  if (f.desde) condiciones.push(`(a.fecha AT TIME ZONE ${param(f.zonaHoraria)})::date >= ${param(f.desde)}::date`);
  if (f.hasta) condiciones.push(`(a.fecha AT TIME ZONE ${param(f.zonaHoraria)})::date <= ${param(f.hasta)}::date`);
  return { where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '', params };
}

export class PgAuditoriaRepository implements AuditoriaRepository {
  constructor(private readonly db: Database) {}

  async listar(filtro: FiltroAuditoria, limit: number, offset: number) {
    const { where, params } = condicionesAuditoria(filtro);
    const total = await this.db.one<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM auditoria a ${where}`,
      params,
    );
    const data = await this.db.query<RegistroAuditoriaVista>(
      `SELECT ${COLUMNAS} FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id ${where}
       ORDER BY a.fecha DESC, a.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    return { data, total: total?.total ?? 0 };
  }

  exportar(filtro: FiltroAuditoria, max: number): Promise<RegistroAuditoriaVista[]> {
    const { where, params } = condicionesAuditoria(filtro);
    return this.db.query<RegistroAuditoriaVista>(
      `SELECT ${COLUMNAS} FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id ${where}
       ORDER BY a.fecha DESC, a.id DESC LIMIT $${params.length + 1}`,
      [...params, max],
    );
  }
}

/** Persiste la auditoría general. Un fallo al auditar no debe tumbar la operación de negocio. */
export class PgAuditLogger implements AuditLogger {
  constructor(private readonly db: Database) {}

  async registrar(r: RegistroAuditoria): Promise<void> {
    try {
      await this.db.execute(
        `INSERT INTO auditoria (usuario_id, entidad, entidad_id, accion, datos_antes, datos_despues, ip)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
        [
          r.usuarioId,
          r.entidad,
          r.entidadId === undefined || r.entidadId === null ? null : String(r.entidadId),
          r.accion,
          r.antes === undefined ? null : JSON.stringify(r.antes),
          r.despues === undefined ? null : JSON.stringify(r.despues),
          r.ip ?? null,
        ],
      );
    } catch (error) {
      console.error('No se pudo registrar la auditoría', error);
    }
  }
}
