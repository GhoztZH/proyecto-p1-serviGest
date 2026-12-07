import type { AuditLogger, CuentasUsuario } from '../../../shared/application/ports.js';
import { offsetDe, pagina, type Pagina, type Paginacion } from '../../../shared/application/pagination.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../shared/domain/errors.js';
import { identificacionValida } from '../../../shared/domain/identificacion.js';
import { puedeVerCliente } from '../domain/acceso-cliente.js';
import type { Cliente, ClienteCambios, ClienteConSedes, ClienteNuevo, ClienteRepository, FiltroClientes, Sede, SedeDatos } from '../domain/cliente.types.js';

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

/** Clientes y sus sedes. Solo el ADMIN escribe; gestión consulta; el CLIENTE ve lo suyo. */
export class ClienteService {
  constructor(
    private readonly repo: ClienteRepository,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
    private readonly cuentas: CuentasUsuario,
  ) {}

  async listar(filtro: Omit<FiltroClientes, 'limit' | 'offset'> & Paginacion): Promise<Pagina<Cliente>> {
    const { page, limit, ...resto } = filtro;
    const { filas, total } = await this.repo.listar({ ...resto, limit, offset: offsetDe({ page, limit }) });
    return pagina(filas, total, { page, limit });
  }

  async obtener(id: number, actor: AuthUser): Promise<ClienteConSedes> {
    if (!puedeVerCliente(actor, id)) throw new ForbiddenError('Solo puede consultar su propio cliente');
    const cliente = await this.repo.buscarPorId(id);
    if (!cliente) throw new NotFoundError('Cliente');
    return { ...cliente, sedes: await this.repo.listarSedes(id) };
  }

  async crear(datos: ClienteNuevo, ctx: Contexto): Promise<ClienteConSedes> {
    await this.validarIdentificacion(datos.identificacion);
    if (datos.cuenta && !datos.cuenta.password) throw ValidationError.campo('cuenta.password', 'La contraseña de la cuenta es obligatoria');

    return this.uow.run(async () => {
      const id = await this.repo.crear({
        identificacion: datos.identificacion,
        razon_social: datos.razon_social,
        email: datos.email,
        telefono: datos.telefono ?? null,
        direccion: datos.direccion ?? null,
      });
      for (const sede of datos.sedes ?? []) await this.repo.crearSede(id, sede);
      if (datos.cuenta) {
        const usuarioId = await this.cuentas.crear({ email: datos.cuenta.email, password: datos.cuenta.password!, nombre: datos.razon_social, rol: 'CLIENTE' });
        await this.repo.vincularCuenta(id, usuarioId);
      }
      const creado = await this.obtener(id, ctx.actor);
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'clientes', entidadId: id, accion: 'CREAR', despues: resumen(creado), ip: ctx.ip });
      return creado;
    });
  }

  async actualizar(id: number, cambios: ClienteCambios, ctx: Contexto): Promise<ClienteConSedes> {
    const antes = await this.repo.buscarPorId(id);
    if (!antes) throw new NotFoundError('Cliente');
    if (cambios.identificacion !== undefined && cambios.identificacion !== antes.identificacion) {
      await this.validarIdentificacion(cambios.identificacion, id);
    }
    const { cuenta, ...ficha } = cambios;
    if (cuenta && antes.usuario_id === null && !cuenta.password) {
      throw ValidationError.campo('cuenta.password', 'La contraseña de la cuenta es obligatoria');
    }

    return this.uow.run(async () => {
      if (Object.keys(ficha).length > 0) await this.repo.actualizar(id, ficha);
      if (antes.usuario_id !== null) {
        // Desactivar el cliente también desactiva su cuenta de acceso (contrato).
        if (cuenta || ficha.activo !== undefined || ficha.razon_social !== undefined) {
          await this.cuentas.actualizar(antes.usuario_id, { email: cuenta?.email, activo: ficha.activo, nombre: ficha.razon_social });
        }
      } else if (cuenta) {
        const usuarioId = await this.cuentas.crear({
          email: cuenta.email,
          password: cuenta.password!,
          nombre: ficha.razon_social ?? antes.razon_social,
          rol: 'CLIENTE',
        });
        await this.repo.vincularCuenta(id, usuarioId);
      }
      const despues = await this.obtener(id, ctx.actor);
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'clientes', entidadId: id, accion: 'ACTUALIZAR', antes: resumen(antes), despues: resumen(despues), ip: ctx.ip });
      return despues;
    });
  }

  async eliminar(id: number, ctx: Contexto): Promise<void> {
    const cliente = await this.repo.buscarPorId(id);
    if (!cliente) throw new NotFoundError('Cliente');
    if (await this.repo.tieneSolicitudes(id)) throw new ConflictError('El cliente tiene solicitudes registradas; desactívelo en lugar de eliminarlo');
    if (cliente.usuario_id !== null && (await this.cuentas.tieneActividad(cliente.usuario_id))) {
      throw new ConflictError('La cuenta del cliente ya tiene actividad registrada (accesos al sistema); por trazabilidad no se elimina, desactívelo en su lugar', { motivo: 'HISTORIAL' });
    }
    await this.uow.run(async () => {
      await this.repo.eliminar(id);
      if (cliente.usuario_id !== null) await this.cuentas.eliminarODesactivar(cliente.usuario_id);
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'clientes', entidadId: id, accion: 'ELIMINAR', antes: resumen(cliente), ip: ctx.ip });
    });
  }

  // ---- Sedes ---------------------------------------------------------------

  async listarSedes(clienteId: number, actor: AuthUser): Promise<Sede[]> {
    if (!puedeVerCliente(actor, clienteId)) throw new ForbiddenError('Solo puede consultar las sedes de su cliente');
    if (!(await this.repo.buscarPorId(clienteId))) throw new NotFoundError('Cliente');
    return this.repo.listarSedes(clienteId);
  }

  async crearSede(clienteId: number, datos: SedeDatos, ctx: Contexto): Promise<Sede> {
    if (!(await this.repo.buscarPorId(clienteId))) throw new NotFoundError('Cliente');
    return this.uow.run(async () => {
      const id = await this.repo.crearSede(clienteId, datos);
      const sede = (await this.repo.buscarSede(clienteId, id))!;
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'sedes', entidadId: id, accion: 'CREAR', despues: datos, ip: ctx.ip });
      return sede;
    });
  }

  async actualizarSede(clienteId: number, sedeId: number, cambios: Partial<SedeDatos> & { activo?: boolean }, ctx: Contexto): Promise<Sede> {
    const antes = await this.repo.buscarSede(clienteId, sedeId);
    if (!antes) throw new NotFoundError('Sede');
    return this.uow.run(async () => {
      await this.repo.actualizarSede(sedeId, cambios);
      const despues = (await this.repo.buscarSede(clienteId, sedeId))!;
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'sedes',
        entidadId: sedeId,
        accion: 'ACTUALIZAR',
        antes: { nombre: antes.nombre, direccion: antes.direccion, activo: antes.activo },
        despues: { nombre: despues.nombre, direccion: despues.direccion, activo: despues.activo },
        ip: ctx.ip,
      });
      return despues;
    });
  }

  async eliminarSede(clienteId: number, sedeId: number, ctx: Contexto): Promise<void> {
    const sede = await this.repo.buscarSede(clienteId, sedeId);
    if (!sede) throw new NotFoundError('Sede');
    if (await this.repo.sedeTieneSolicitudes(sedeId)) throw new ConflictError('La sede tiene solicitudes registradas; desactívela en lugar de eliminarla');
    await this.uow.run(async () => {
      await this.repo.eliminarSede(sedeId);
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'sedes', entidadId: sedeId, accion: 'ELIMINAR', antes: { nombre: sede.nombre, direccion: sede.direccion }, ip: ctx.ip });
    });
  }

  private async validarIdentificacion(identificacion: string, exceptoId?: number): Promise<void> {
    if (!identificacionValida(identificacion)) {
      throw ValidationError.campo('identificacion', 'Ingrese una cédula (10 dígitos) o un RUC (13 dígitos, termina en 001) válidos');
    }
    if (await this.repo.existeIdentificacion(identificacion, exceptoId)) throw new ConflictError('Ya existe un cliente con esa identificación');
  }
}

function resumen(c: Cliente) {
  return { identificacion: c.identificacion, razon_social: c.razon_social, email: c.email, telefono: c.telefono, direccion: c.direccion, activo: c.activo };
}
