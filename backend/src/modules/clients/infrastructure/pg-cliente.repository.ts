import type { Database } from '../../../shared/db/database.js';
import type { Cliente, ClienteFicha, ClienteRepository, FiltroClientes, Sede, SedeDatos } from '../domain/cliente.types.js';

const FICHA = `
  SELECT c.id, c.usuario_id, c.identificacion, c.razon_social, c.email, c.telefono, c.direccion, c.activo,
         c.created_at, c.updated_at, u.email AS cuenta_email,
         (SELECT COUNT(*)::int FROM sedes s WHERE s.cliente_id = c.id) AS total_sedes,
         (SELECT COUNT(*)::int FROM solicitudes so WHERE so.cliente_id = c.id) AS total_solicitudes
    FROM clientes c
    LEFT JOIN usuarios u ON u.id = c.usuario_id`;

const COLUMNAS: (keyof ClienteFicha)[] = ['identificacion', 'razon_social', 'email', 'telefono', 'direccion', 'activo'];
const SEDE = `SELECT id, cliente_id, nombre, direccion, activo, created_at FROM sedes`;

export class PgClienteRepository implements ClienteRepository {
  constructor(private readonly db: Database) {}

  async listar(filtro: FiltroClientes): Promise<{ filas: Cliente[]; total: number }> {
    const condiciones: string[] = [];
    const params: unknown[] = [];
    if (filtro.q) {
      params.push(`%${filtro.q}%`);
      condiciones.push(`(c.razon_social ILIKE $${params.length} OR c.identificacion ILIKE $${params.length} OR c.email ILIKE $${params.length})`);
    }
    if (filtro.activo !== undefined) {
      params.push(filtro.activo);
      condiciones.push(`c.activo = $${params.length}`);
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const total = await this.db.one<{ total: number }>(`SELECT COUNT(*)::int AS total FROM clientes c ${where}`, params);
    const filas = await this.db.query<Cliente>(
      `${FICHA} ${where} ORDER BY c.activo DESC, c.razon_social LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, filtro.limit, filtro.offset],
    );
    return { filas, total: total?.total ?? 0 };
  }

  buscarPorId(id: number): Promise<Cliente | undefined> {
    return this.db.one<Cliente>(`${FICHA} WHERE c.id = $1`, [id]);
  }

  async existeIdentificacion(identificacion: string, exceptoId?: number): Promise<boolean> {
    return (await this.db.one(`SELECT 1 FROM clientes WHERE identificacion = $1 AND id <> $2`, [identificacion, exceptoId ?? 0])) !== undefined;
  }

  async crear(datos: { identificacion: string; razon_social: string; email: string; telefono: string | null; direccion: string | null }): Promise<number> {
    const fila = await this.db.one<{ id: number }>(
      `INSERT INTO clientes (identificacion, razon_social, email, telefono, direccion)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [datos.identificacion, datos.razon_social, datos.email, datos.telefono, datos.direccion],
    );
    return fila!.id;
  }

  async actualizar(id: number, cambios: ClienteFicha): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [id];
    for (const columna of COLUMNAS) {
      if (cambios[columna] === undefined) continue;
      params.push(cambios[columna]);
      sets.push(`${columna} = $${params.length}`);
    }
    if (sets.length === 0) return;
    await this.db.execute(`UPDATE clientes SET ${sets.join(', ')} WHERE id = $1`, params);
  }

  async vincularCuenta(id: number, usuarioId: number): Promise<void> {
    await this.db.execute(`UPDATE clientes SET usuario_id = $2 WHERE id = $1`, [id, usuarioId]);
  }

  async tieneSolicitudes(id: number): Promise<boolean> {
    return (await this.db.one(`SELECT 1 FROM solicitudes WHERE cliente_id = $1 LIMIT 1`, [id])) !== undefined;
  }

  async eliminar(id: number): Promise<void> {
    await this.db.execute(`DELETE FROM sedes WHERE cliente_id = $1`, [id]);
    await this.db.execute(`DELETE FROM clientes WHERE id = $1`, [id]);
  }

  listarSedes(clienteId: number): Promise<Sede[]> {
    return this.db.query<Sede>(`${SEDE} WHERE cliente_id = $1 ORDER BY activo DESC, nombre`, [clienteId]);
  }

  buscarSede(clienteId: number, sedeId: number): Promise<Sede | undefined> {
    return this.db.one<Sede>(`${SEDE} WHERE cliente_id = $1 AND id = $2`, [clienteId, sedeId]);
  }

  async crearSede(clienteId: number, datos: SedeDatos): Promise<number> {
    const fila = await this.db.one<{ id: number }>(
      `INSERT INTO sedes (cliente_id, nombre, direccion) VALUES ($1, $2, $3) RETURNING id`,
      [clienteId, datos.nombre, datos.direccion],
    );
    return fila!.id;
  }

  async actualizarSede(sedeId: number, cambios: Partial<SedeDatos> & { activo?: boolean }): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [sedeId];
    for (const columna of ['nombre', 'direccion', 'activo'] as const) {
      if (cambios[columna] === undefined) continue;
      params.push(cambios[columna]);
      sets.push(`${columna} = $${params.length}`);
    }
    if (sets.length === 0) return;
    await this.db.execute(`UPDATE sedes SET ${sets.join(', ')} WHERE id = $1`, params);
  }

  async sedeTieneSolicitudes(sedeId: number): Promise<boolean> {
    return (await this.db.one(`SELECT 1 FROM solicitudes WHERE sede_id = $1 LIMIT 1`, [sedeId])) !== undefined;
  }

  async eliminarSede(sedeId: number): Promise<void> {
    await this.db.execute(`DELETE FROM sedes WHERE id = $1`, [sedeId]);
  }
}
