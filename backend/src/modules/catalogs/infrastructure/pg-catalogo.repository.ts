import type { Database } from '../../../shared/db/database.js';
import type {
  CatalogoRepository,
  Categoria,
  CategoriaDatos,
  Especialidad,
  EspecialidadDatos,
  Estado,
  Prioridad,
  PrioridadCambios,
} from '../domain/catalogo.types.js';

const ESPECIALIDAD = `
  SELECT e.id, e.nombre, e.descripcion, e.activo,
         (SELECT COUNT(*)::int FROM tecnico_especialidades te WHERE te.especialidad_id = e.id) AS total_tecnicos,
         (SELECT COUNT(*)::int FROM categorias_servicio c WHERE c.especialidad_id = e.id) AS total_categorias
    FROM especialidades e`;

const CATEGORIA = `
  SELECT c.id, c.nombre, c.descripcion, c.especialidad_id, e.nombre AS especialidad_nombre, c.activo,
         (SELECT COUNT(*)::int FROM solicitudes s WHERE s.categoria_id = c.id) AS total_solicitudes
    FROM categorias_servicio c
    JOIN especialidades e ON e.id = c.especialidad_id`;

/** Construye `SET col = $n` solo con los campos presentes. */
function sets<T extends object>(cambios: T, columnas: (keyof T & string)[], params: unknown[]): string[] {
  const resultado: string[] = [];
  for (const columna of columnas) {
    if (cambios[columna] === undefined) continue;
    params.push(cambios[columna]);
    resultado.push(`${columna} = $${params.length}`);
  }
  return resultado;
}

export class PgCatalogoRepository implements CatalogoRepository {
  constructor(private readonly db: Database) {}

  listarEspecialidades(activo?: boolean): Promise<Especialidad[]> {
    return activo === undefined
      ? this.db.query<Especialidad>(`${ESPECIALIDAD} ORDER BY e.activo DESC, e.nombre`)
      : this.db.query<Especialidad>(`${ESPECIALIDAD} WHERE e.activo = $1 ORDER BY e.nombre`, [activo]);
  }

  buscarEspecialidad(id: number): Promise<Especialidad | undefined> {
    return this.db.one<Especialidad>(`${ESPECIALIDAD} WHERE e.id = $1`, [id]);
  }

  async crearEspecialidad(datos: { nombre: string; descripcion: string | null }): Promise<number> {
    const fila = await this.db.one<{ id: number }>(`INSERT INTO especialidades (nombre, descripcion) VALUES ($1, $2) RETURNING id`, [
      datos.nombre,
      datos.descripcion,
    ]);
    return fila!.id;
  }

  async actualizarEspecialidad(id: number, cambios: EspecialidadDatos): Promise<void> {
    const params: unknown[] = [id];
    const s = sets(cambios, ['nombre', 'descripcion', 'activo'], params);
    if (s.length) await this.db.execute(`UPDATE especialidades SET ${s.join(', ')} WHERE id = $1`, params);
  }

  async eliminarEspecialidad(id: number): Promise<void> {
    await this.db.execute(`DELETE FROM especialidades WHERE id = $1`, [id]);
  }

  listarCategorias(filtro: { activo?: boolean; especialidad_id?: number }): Promise<Categoria[]> {
    const condiciones: string[] = [];
    const params: unknown[] = [];
    if (filtro.activo !== undefined) {
      params.push(filtro.activo);
      condiciones.push(`c.activo = $${params.length}`);
    }
    if (filtro.especialidad_id !== undefined) {
      params.push(filtro.especialidad_id);
      condiciones.push(`c.especialidad_id = $${params.length}`);
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    return this.db.query<Categoria>(`${CATEGORIA} ${where} ORDER BY c.activo DESC, c.nombre`, params);
  }

  buscarCategoria(id: number): Promise<Categoria | undefined> {
    return this.db.one<Categoria>(`${CATEGORIA} WHERE c.id = $1`, [id]);
  }

  async crearCategoria(datos: { nombre: string; descripcion: string | null; especialidad_id: number }): Promise<number> {
    const fila = await this.db.one<{ id: number }>(
      `INSERT INTO categorias_servicio (nombre, descripcion, especialidad_id) VALUES ($1, $2, $3) RETURNING id`,
      [datos.nombre, datos.descripcion, datos.especialidad_id],
    );
    return fila!.id;
  }

  async actualizarCategoria(id: number, cambios: CategoriaDatos): Promise<void> {
    const params: unknown[] = [id];
    const s = sets(cambios, ['nombre', 'descripcion', 'especialidad_id', 'activo'], params);
    if (s.length) await this.db.execute(`UPDATE categorias_servicio SET ${s.join(', ')} WHERE id = $1`, params);
  }

  async eliminarCategoria(id: number): Promise<void> {
    await this.db.execute(`DELETE FROM categorias_servicio WHERE id = $1`, [id]);
  }

  listarPrioridades(): Promise<Prioridad[]> {
    return this.db.query<Prioridad>(`SELECT id, codigo, nombre, horas_plazo, orden FROM prioridades ORDER BY orden`);
  }

  buscarPrioridad(id: number): Promise<Prioridad | undefined> {
    return this.db.one<Prioridad>(`SELECT id, codigo, nombre, horas_plazo, orden FROM prioridades WHERE id = $1`, [id]);
  }

  async actualizarPrioridad(id: number, cambios: PrioridadCambios): Promise<void> {
    const params: unknown[] = [id];
    const s = sets(cambios, ['nombre', 'horas_plazo'], params);
    if (s.length) await this.db.execute(`UPDATE prioridades SET ${s.join(', ')} WHERE id = $1`, params);
  }

  listarEstados(): Promise<Estado[]> {
    return this.db.query<Estado>(`SELECT id, codigo, nombre, es_final, orden FROM estados ORDER BY orden`);
  }
}
