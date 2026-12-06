import { offsetDe, pagina, type Pagina, type Paginacion } from '../../../shared/application/pagination.js';
import type { AuditLogger, CuentasUsuario } from '../../../shared/application/ports.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../shared/domain/errors.js';
import type {
  ClienteActualizar,
  ClienteDetalle,
  ClienteListado,
  ClienteNuevo,
  ClientRepository,
  Sede,
  SedeActualizar,
  SedeNueva,
} from '../domain/client.types.js';
import { esIdentificacionValida } from '../domain/identificacion.js';

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

const MENSAJE_IDENTIFICACION = 'La identificación debe ser una cédula (10 dígitos) o RUC (13 dígitos terminado en 001) válidos';

function asegurarAccesoCliente(actor: AuthUser, clienteId: number): void {
  if (actor.rol === 'CLIENTE' && actor.clienteId !== clienteId) {
    throw new NotFoundError('Cliente');
  }
}

function validarNombresSedesUnicos(sedes: SedeNueva[]): void {
  const vistos = new Set<string>();
  for (const sede of sedes) {
    const clave = sede.nombre.trim().toLowerCase();
    if (vistos.has(clave)) {
      throw ValidationError.campo('sedes', `Nombre de sede duplicado: ${sede.nombre}`);
    }
    vistos.add(clave);
  }
}

/**
 * Casos de uso de empresas clientes y sus sedes físicas.
 */
export class ClientService {
  constructor(
    private readonly repo: ClientRepository,
    private readonly cuentas: CuentasUsuario,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
  ) {}

  async listar(filtro: Paginacion & { q?: string; activo?: boolean }): Promise<Pagina<ClienteListado>> {
    const { filas, total } = await this.repo.listar({ ...filtro, offset: offsetDe(filtro) });
    return pagina(filas, total, filtro);
  }

  async obtener(id: number, actor: AuthUser): Promise<ClienteDetalle> {
    asegurarAccesoCliente(actor, id);
    const cliente = await this.repo.buscarPorId(id);
    if (!cliente) throw new NotFoundError('Cliente');
    return cliente;
  }

  async crear(datos: ClienteNuevo, ctx: Contexto): Promise<ClienteDetalle> {
    if (!esIdentificacionValida(datos.identificacion)) {
      throw ValidationError.campo('identificacion', MENSAJE_IDENTIFICACION);
    }
    if (datos.sedes?.length) {
      validarNombresSedesUnicos(datos.sedes);
    }

    return this.uow.run(async () => {
      if (await this.repo.existeIdentificacion(datos.identificacion)) {
        throw new ConflictError('Ya existe un cliente con esa identificación');
      }

      const usuarioId = datos.cuenta
        ? await this.cuentas.crear({
            email: datos.cuenta.email,
            password: datos.cuenta.password,
            nombre: datos.razon_social,
            rol: 'CLIENTE',
          })
        : null;

      const clienteId = await this.repo.crear({
        usuarioId,
        identificacion: datos.identificacion,
        razonSocial: datos.razon_social,
        email: datos.email,
        telefono: datos.telefono ?? null,
        direccion: datos.direccion ?? null,
      });

      for (const sede of datos.sedes ?? []) {
        await this.repo.crearSede(clienteId, sede);
      }

      const creado = await this.repo.buscarPorId(clienteId);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'clientes',
        entidadId: clienteId,
        accion: 'CREAR',
        despues: creado,
        ip: ctx.ip,
      });
      return creado!;
    });
  }

  async actualizar(id: number, cambios: ClienteActualizar, ctx: Contexto): Promise<ClienteDetalle> {
    if (cambios.identificacion !== undefined && !esIdentificacionValida(cambios.identificacion)) {
      throw ValidationError.campo('identificacion', MENSAJE_IDENTIFICACION);
    }

    return this.uow.run(async () => {
      const antes = await this.repo.buscarPorId(id);
      if (!antes) throw new NotFoundError('Cliente');

      if (cambios.identificacion !== undefined && (await this.repo.existeIdentificacion(cambios.identificacion, id))) {
        throw new ConflictError('Ya existe un cliente con esa identificación');
      }

      await this.repo.actualizar(id, cambios);

      if (cambios.activo === false && antes.usuario_id !== null) {
        await this.cuentas.actualizar(antes.usuario_id, { activo: false });
      }

      const despues = await this.repo.buscarPorId(id);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'clientes',
        entidadId: id,
        accion: 'ACTUALIZAR',
        antes,
        despues,
        ip: ctx.ip,
      });
      return despues!;
    });
  }

  eliminar(id: number, ctx: Contexto): Promise<void> {
    return this.uow.run(async () => {
      const antes = await this.repo.buscarPorId(id);
      if (!antes) throw new NotFoundError('Cliente');

      if (await this.repo.tieneSolicitudes(id)) {
        throw new ConflictError('No se puede eliminar el cliente porque tiene solicitudes registradas');
      }

      await this.repo.eliminar(id);

      if (antes.usuario_id !== null) {
        await this.cuentas.eliminarODesactivar(antes.usuario_id);
      }

      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'clientes',
        entidadId: id,
        accion: 'ELIMINAR',
        antes,
        ip: ctx.ip,
      });
    });
  }

  async listarSedes(clienteId: number, actor: AuthUser): Promise<Sede[]> {
    asegurarAccesoCliente(actor, clienteId);
    const cliente = await this.repo.buscarPorId(clienteId);
    if (!cliente) throw new NotFoundError('Cliente');
    return this.repo.listarSedes(clienteId);
  }

  crearSede(clienteId: number, datos: SedeNueva, ctx: Contexto): Promise<Sede> {
    return this.uow.run(async () => {
      const cliente = await this.repo.buscarPorId(clienteId);
      if (!cliente) throw new NotFoundError('Cliente');

      if (await this.repo.existeNombreSede(clienteId, datos.nombre)) {
        throw new ConflictError('Ya existe una sede con ese nombre para este cliente');
      }

      const sede = await this.repo.crearSede(clienteId, datos);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'sedes',
        entidadId: sede.id,
        accion: 'CREAR',
        despues: sede,
        ip: ctx.ip,
      });
      return sede;
    });
  }

  actualizarSede(clienteId: number, sedeId: number, cambios: SedeActualizar, ctx: Contexto): Promise<Sede> {
    return this.uow.run(async () => {
      const antes = await this.repo.buscarSede(clienteId, sedeId);
      if (!antes) throw new NotFoundError('Sede');

      if (cambios.nombre !== undefined && (await this.repo.existeNombreSede(clienteId, cambios.nombre, sedeId))) {
        throw new ConflictError('Ya existe una sede con ese nombre para este cliente');
      }

      const despues = await this.repo.actualizarSede(clienteId, sedeId, cambios);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'sedes',
        entidadId: sedeId,
        accion: 'ACTUALIZAR',
        antes,
        despues,
        ip: ctx.ip,
      });
      return despues!;
    });
  }

  eliminarSede(clienteId: number, sedeId: number, ctx: Contexto): Promise<void> {
    return this.uow.run(async () => {
      const antes = await this.repo.buscarSede(clienteId, sedeId);
      if (!antes) throw new NotFoundError('Sede');

      if (await this.repo.sedeTieneSolicitudes(sedeId)) {
        throw new ConflictError('No se puede eliminar la sede porque tiene solicitudes asociadas');
      }

      await this.repo.eliminarSede(clienteId, sedeId);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'sedes',
        entidadId: sedeId,
        accion: 'ELIMINAR',
        antes,
        ip: ctx.ip,
      });
    });
  }
}
