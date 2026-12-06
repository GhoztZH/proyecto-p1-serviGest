import type { Database } from '../../../shared/db/database.js';
import type {
  Cliente,
  ClienteActualizar,
  ClienteDetalle,
  ClienteListado,
  ClientRepository,
  FiltroClientes,
  Sede,
  SedeActualizar,
  SedeNueva,
} from '../domain/client.types.js';

const COLUMNAS_CLIENTE = `
  c.id, c.usuario_id, c.identificacion, c.razon_social, c.email,
  c.telefono, c.direccion, c.activo, c.created_at, c.updated_at
`;

const COLUMNAS_SEDE = `id, cliente_id, nombre, direccion, activo, created_at`;

interface ClienteRow extends Cliente {
  cuenta_email: string | null;
  cuenta_activo: boolean | null;
}

export class PgClientRepository implements ClientRepository {
  constructor(private readonly db: Database) {}

  async listar(filtro: FiltroClientes): Promise<{ filas: ClienteListado[]; total: number }> {
    const condiciones: string[] = [];
    const params: unknown[] = [];

    if (filtro.q) {
      params.push(`%${filtro.q}%`);
      const p = `$${params.length}`;
      condiciones.push(`(c.razon_social ILIKE ${p} OR c.identificacion ILIKE ${p} OR c.email ILIKE ${p})`);
    }
    if (filtro.activo !== undefined) {
      params.push(filtro.activo);
      condiciones.push(`c.activo = $${params.length}`);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const total = await this.db.one<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM clientes c ${where}`,
      params,
    );

    const filas = await this.db.query<ClienteListado>(
      `SELECT ${COLUMNAS_CLIENTE},
              u.email AS cuenta_email,
              (SELECT COUNT(*)::int FROM sedes s WHERE s.cliente_id = c.id) AS total_sedes
         FROM clientes c
         LEFT JOIN usuarios u ON u.id = c.usuario_id
         ${where}
        ORDER BY c.razon_social ASC, c.id ASC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, filtro.limit, filtro.offset],
    );

    return { filas, total: total?.total ?? 0 };
  }

  async buscarPorId(id: number): Promise<ClienteDetalle | undefined> {
    const cliente = await this.db.one<ClienteRow>(
      `SELECT ${COLUMNAS_CLIENTE},
              u.email AS cuenta_email,
              u.activo AS cuenta_activo
         FROM clientes c
         LEFT JOIN usuarios u ON u.id = c.usuario_id
        WHERE c.id = $1`,
      [id],
    );
    if (!cliente) return undefined;

    const sedes = await this.listarSedes(id);
    return { ...cliente, sedes };
  }

  async existeIdentificacion(identificacion: string, exceptoId?: number): Promise<boolean> {
    const fila = await this.db.one(
      `SELECT 1 FROM clientes WHERE identificacion = $1 AND id <> $2`,
      [identificacion, exceptoId ?? 0],
    );
    return fila !== undefined;
  }

  async crear(datos: {
    usuarioId: number | null;
    identificacion: string;
    razonSocial: string;
    email: string;
    telefono: string | null;
    direccion: string | null;
  }): Promise<number> {
    const fila = await this.db.one<{ id: number }>(
      `INSERT INTO clientes (usuario_id, identificacion, razon_social, email, telefono, direccion)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [datos.usuarioId, datos.identificacion, datos.razonSocial, datos.email, datos.telefono, datos.direccion],
    );
    return fila!.id;
  }

  async actualizar(id: number, cambios: ClienteActualizar): Promise<void> {
    await this.db.execute(
      `UPDATE clientes
          SET identificacion = COALESCE($2, identificacion),
              razon_social   = COALESCE($3, razon_social),
              email          = COALESCE($4, email),
              telefono       = CASE WHEN $5::boolean THEN $6 ELSE telefono END,
              direccion      = CASE WHEN $7::boolean THEN $8 ELSE direccion END,
              activo         = COALESCE($9, activo)
        WHERE id = $1`,
      [
        id,
        cambios.identificacion ?? null,
        cambios.razon_social ?? null,
        cambios.email ?? null,
        cambios.telefono !== undefined,
        cambios.telefono ?? null,
        cambios.direccion !== undefined,
        cambios.direccion ?? null,
        cambios.activo ?? null,
      ],
    );
  }

  async tieneSolicitudes(clienteId: number): Promise<boolean> {
    const fila = await this.db.one(`SELECT 1 FROM solicitudes WHERE cliente_id = $1 LIMIT 1`, [clienteId]);
    return fila !== undefined;
  }

  async eliminar(id: number): Promise<void> {
    // `sedes.cliente_id` usa ON DELETE RESTRICT en el esquema; al no existir solicitudes,
    // se eliminan sus sedes antes de eliminar el cliente dentro de la misma transacción.
    await this.db.execute(`DELETE FROM sedes WHERE cliente_id = $1`, [id]);
    await this.db.execute(`DELETE FROM clientes WHERE id = $1`, [id]);
  }

  listarSedes(clienteId: number): Promise<Sede[]> {
    return this.db.query<Sede>(
      `SELECT ${COLUMNAS_SEDE} FROM sedes WHERE cliente_id = $1 ORDER BY nombre ASC, id ASC`,
      [clienteId],
    );
  }

  buscarSede(clienteId: number, sedeId: number): Promise<Sede | undefined> {
    return this.db.one<Sede>(
      `SELECT ${COLUMNAS_SEDE} FROM sedes WHERE id = $1 AND cliente_id = $2`,
      [sedeId, clienteId],
    );
  }

  async existeNombreSede(clienteId: number, nombre: string, exceptoSedeId?: number): Promise<boolean> {
    const fila = await this.db.one(
      `SELECT 1 FROM sedes WHERE cliente_id = $1 AND LOWER(nombre) = LOWER($2) AND id <> $3`,
      [clienteId, nombre, exceptoSedeId ?? 0],
    );
    return fila !== undefined;
  }

  async crearSede(clienteId: number, datos: SedeNueva): Promise<Sede> {
    const fila = await this.db.one<Sede>(
      `INSERT INTO sedes (cliente_id, nombre, direccion)
       VALUES ($1, $2, $3)
       RETURNING ${COLUMNAS_SEDE}`,
      [clienteId, datos.nombre, datos.direccion],
    );
    return fila!;
  }

  actualizarSede(clienteId: number, sedeId: number, cambios: SedeActualizar): Promise<Sede | undefined> {
    return this.db.one<Sede>(
      `UPDATE sedes
          SET nombre    = COALESCE($3, nombre),
              direccion = COALESCE($4, direccion),
              activo    = COALESCE($5, activo)
        WHERE id = $1 AND cliente_id = $2
        RETURNING ${COLUMNAS_SEDE}`,
      [sedeId, clienteId, cambios.nombre ?? null, cambios.direccion ?? null, cambios.activo ?? null],
    );
  }

  async sedeTieneSolicitudes(sedeId: number): Promise<boolean> {
    const fila = await this.db.one(`SELECT 1 FROM solicitudes WHERE sede_id = $1 LIMIT 1`, [sedeId]);
    return fila !== undefined;
  }

  async eliminarSede(clienteId: number, sedeId: number): Promise<void> {
    await this.db.execute(`DELETE FROM sedes WHERE id = $1 AND cliente_id = $2`, [sedeId, clienteId]);
  }
}
