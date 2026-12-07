import { offsetDe, pagina, type Pagina, type Paginacion } from '../../../shared/application/pagination.js';
import type { AuditLogger, CuentaNueva, CuentasUsuario, PasswordHasher } from '../../../shared/application/ports.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser, Rol } from '../../../shared/domain/auth-user.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../../shared/domain/errors.js';
import { ROLES_INTERNOS, type RolInterno, type Usuario } from '../domain/user.types.js';
import type { UserRepository } from '../domain/user.types.js';

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

/**
 * Gestión de cuentas internas (ADMIN, COORDINADOR).
 * Implementa además `CuentasUsuario`, el contrato que consumen clientes y técnicos
 * para crear la cuenta de acceso de sus perfiles dentro de la misma transacción.
 */
export class UserService implements CuentasUsuario {
  constructor(
    private readonly repo: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
  ) {}

  async listar(filtro: Paginacion & { q?: string; rol?: Rol; activo?: boolean }): Promise<Pagina<Usuario>> {
    const { filas, total } = await this.repo.listar({ ...filtro, offset: offsetDe(filtro) });
    return pagina(filas, total, filtro);
  }

  async obtener(id: number): Promise<Usuario> {
    const usuario = await this.repo.buscarPorId(id);
    if (!usuario) throw new NotFoundError('Usuario');
    return usuario;
  }

  crearInterno(datos: { nombre: string; email: string; password: string; rol: RolInterno }, ctx: Contexto): Promise<Usuario> {
    return this.uow.run(async () => {
      const id = await this.crear(datos);
      const usuario = await this.obtener(id);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'usuarios',
        entidadId: id,
        accion: 'CREAR',
        despues: usuario,
        ip: ctx.ip,
      });
      return usuario;
    });
  }

  actualizarInterno(id: number, cambios: { nombre?: string; email?: string; activo?: boolean; rol?: RolInterno }, ctx: Contexto): Promise<Usuario> {
    return this.uow.run(async () => {
      const antes = await this.obtener(id);
      if (cambios.rol !== undefined && cambios.rol !== antes.rol) {
        if (id === ctx.actor.id) throw new BusinessRuleError('No puede cambiar su propio rol');
        if (!(ROLES_INTERNOS as readonly string[]).includes(antes.rol)) {
          throw new BusinessRuleError(
            antes.rol === 'TECNICO'
              ? 'El rol de un técnico no se cambia: su ficha técnica depende de él. Desactívelo y registre una cuenta nueva con el rol que corresponda'
              : 'El rol de un cliente no se cambia desde Colaboradores',
          );
        }
        if (antes.rol === 'ADMIN' && antes.activo && (await this.repo.contarAdminsActivos(id)) === 0) {
          throw new BusinessRuleError('Debe existir al menos un administrador activo');
        }
      }
      if (cambios.activo === false) {
        if (id === ctx.actor.id) throw new BusinessRuleError('No puede desactivar su propia cuenta');
        if (antes.rol === 'ADMIN' && (await this.repo.contarAdminsActivos(id)) === 0) {
          throw new BusinessRuleError('Debe existir al menos un administrador activo');
        }
      }
      await this.actualizar(id, cambios);
      const despues = await this.obtener(id);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'usuarios',
        entidadId: id,
        accion: 'ACTUALIZAR',
        antes,
        despues,
        ip: ctx.ip,
      });
      return despues;
    });
  }

  /**
   * Elimina un colaborador que nunca dejó rastro. Si ya tiene actividad (accesos, cambios, solicitudes),
   * responde 409 HISTORIAL: por trazabilidad no se borra, pero puede desactivarse.
   */
  eliminarInterno(id: number, ctx: Contexto): Promise<void> {
    return this.uow.run(async () => {
      const usuario = await this.obtener(id);
      if (id === ctx.actor.id) throw new BusinessRuleError('No puede eliminar su propia cuenta');
      if (usuario.rol === 'CLIENTE') throw new BusinessRuleError('Los clientes se eliminan desde Clientes y sedes');
      if (usuario.rol === 'TECNICO') {
        throw new ConflictError('Es un técnico: se elimina desde Fichas técnicas, que también gestiona su ficha', { motivo: 'TECNICO' });
      }
      if (usuario.rol === 'ADMIN' && usuario.activo && (await this.repo.contarAdminsActivos(id)) === 0) {
        throw new BusinessRuleError('Debe existir al menos un administrador activo');
      }
      if (!(await this.repo.eliminarSiSinRastro(id))) {
        throw new ConflictError(
          'Tiene actividad registrada en el sistema (accesos o cambios auditados); por trazabilidad no se elimina, pero puede desactivarse',
          { motivo: 'HISTORIAL' },
        );
      }
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'usuarios', entidadId: id, accion: 'ELIMINAR', antes: usuario, ip: ctx.ip });
    });
  }

  restablecerPassword(id: number, password: string, ctx: Contexto): Promise<void> {
    return this.uow.run(async () => {
      await this.obtener(id);
      await this.repo.cambiarPassword(id, await this.hasher.hash(password));
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'usuarios',
        entidadId: id,
        accion: 'RESTABLECER_PASSWORD',
        ip: ctx.ip,
      });
    });
  }

  // ---- CuentasUsuario (contrato para otros módulos) ------------------------

  async crear(cuenta: CuentaNueva): Promise<number> {
    if (await this.repo.existeEmail(cuenta.email)) {
      throw new ConflictError('Ya existe una cuenta con ese correo de acceso');
    }
    return this.repo.crear({
      email: cuenta.email,
      passwordHash: await this.hasher.hash(cuenta.password),
      nombre: cuenta.nombre,
      rol: cuenta.rol,
    });
  }

  async actualizar(id: number, cambios: { nombre?: string; email?: string; activo?: boolean; rol?: RolInterno }): Promise<void> {
    if (cambios.email && (await this.repo.existeEmail(cambios.email, id))) {
      throw new ConflictError('Ya existe una cuenta con ese correo de acceso');
    }
    await this.repo.actualizar(id, cambios);
  }

  tieneActividad(id: number): Promise<boolean> {
    return this.repo.tieneActividad(id);
  }

  async eliminarODesactivar(id: number): Promise<void> {
    const eliminada = await this.repo.eliminarSiSinRastro(id);
    if (!eliminada) await this.repo.actualizar(id, { activo: false });
  }
}
