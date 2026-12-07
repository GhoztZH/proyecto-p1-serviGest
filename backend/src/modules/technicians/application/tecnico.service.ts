import type { AuditLogger, CuentasUsuario } from '../../../shared/application/ports.js';
import { pagina, type Pagina, type Paginacion, offsetDe } from '../../../shared/application/pagination.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../shared/domain/errors.js';
import { cedulaValida } from '../../../shared/domain/identificacion.js';
import { puedeVerTecnico } from '../domain/acceso-tecnico.js';
import type { FiltroTecnicos, Tecnico, TecnicoCambios, TecnicoNuevo, TecnicoRepository } from '../domain/tecnico.types.js';

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

const CARGA_POR_DEFECTO = 5;

/** Fichas de técnicos: el técnico gestiona su disponibilidad y el ADMIN administra las fichas. */
export class TecnicoService {
  constructor(
    private readonly repo: TecnicoRepository,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
    private readonly cuentas: CuentasUsuario,
  ) {}

  async obtener(id: number, actor: AuthUser): Promise<Tecnico> {
    if (!puedeVerTecnico(actor, id)) throw new ForbiddenError('Solo puede consultar su propia ficha de técnico');
    const tecnico = await this.repo.buscarPorId(id);
    if (!tecnico) throw new NotFoundError('Técnico');
    return tecnico;
  }

  async listar(filtro: Omit<FiltroTecnicos, 'limit' | 'offset'> & Paginacion): Promise<Pagina<Tecnico>> {
    const { page, limit, ...resto } = filtro;
    const { filas, total } = await this.repo.listar({ ...resto, limit, offset: offsetDe({ page, limit }) });
    return pagina(filas, total, { page, limit });
  }

  async crear(datos: TecnicoNuevo, ctx: Contexto): Promise<Tecnico> {
    await this.validarCedula(datos.cedula);
    await this.validarEspecialidades(datos.especialidades);
    return this.uow.run(async () => {
      const usuarioId = await this.cuentas.crear({ email: datos.email, password: datos.password, nombre: datos.nombre, rol: 'TECNICO' });
      const id = await this.repo.crear({
        usuarioId,
        cedula: datos.cedula,
        telefono: datos.telefono ?? null,
        maxSolicitudesActivas: datos.max_solicitudes_activas ?? CARGA_POR_DEFECTO,
      });
      await this.repo.reemplazarEspecialidades(id, datos.especialidades);
      const creado = (await this.repo.buscarPorId(id))!;
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'tecnicos', entidadId: id, accion: 'CREAR', despues: resumen(creado), ip: ctx.ip });
      return creado;
    });
  }

  async actualizar(id: number, cambios: TecnicoCambios, ctx: Contexto): Promise<Tecnico> {
    const antes = await this.repo.buscarPorId(id);
    if (!antes) throw new NotFoundError('Técnico');
    if (cambios.cedula !== undefined && cambios.cedula !== antes.cedula) await this.validarCedula(cambios.cedula, id);
    if (cambios.especialidades !== undefined) await this.validarEspecialidades(cambios.especialidades);

    return this.uow.run(async () => {
      const { nombre, email, especialidades, ...ficha } = cambios;
      if (nombre !== undefined || email !== undefined || ficha.activo !== undefined) {
        await this.cuentas.actualizar(antes.usuario_id, { nombre, email, activo: ficha.activo });
      }
      if (Object.keys(ficha).length > 0) await this.repo.actualizar(id, ficha);
      if (especialidades !== undefined) await this.repo.reemplazarEspecialidades(id, especialidades);
      const despues = (await this.repo.buscarPorId(id))!;
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'tecnicos', entidadId: id, accion: 'ACTUALIZAR', antes: resumen(antes), despues: resumen(despues), ip: ctx.ip });
      return despues;
    });
  }

  async eliminar(id: number, ctx: Contexto): Promise<void> {
    const tecnico = await this.repo.buscarPorId(id);
    if (!tecnico) throw new NotFoundError('Técnico');
    if (tecnico.carga_actual > 0) {
      const n = tecnico.carga_actual;
      throw new ConflictError(
        `El técnico tiene ${n} solicitud${n === 1 ? '' : 'es'} activa${n === 1 ? '' : 's'}. Reasígnala${n === 1 ? '' : 's'} antes de eliminarlo`,
        { motivo: 'CARGA_ACTIVA', activas: n },
      );
    }
    if ((await this.repo.tieneAsignaciones(id)) || (await this.cuentas.tieneActividad(tecnico.usuario_id))) {
      throw new ConflictError(
        'El técnico tiene actividad registrada (solicitudes atendidas o accesos al sistema); por trazabilidad no se elimina, pero puede desactivarse',
        { motivo: 'HISTORIAL' },
      );
    }
    await this.uow.run(async () => {
      await this.repo.eliminar(id);
      await this.cuentas.eliminarODesactivar(tecnico.usuario_id);
      await this.audit.registrar({ usuarioId: ctx.actor.id, entidad: 'tecnicos', entidadId: id, accion: 'ELIMINAR', antes: resumen(tecnico), ip: ctx.ip });
    });
  }

  async cambiarMiDisponibilidad(disponible: boolean, ctx: Contexto): Promise<Tecnico> {
    const tecnicoId = ctx.actor.tecnicoId;
    if (ctx.actor.rol !== 'TECNICO' || tecnicoId === null) {
      throw new ForbiddenError('Solo un técnico puede cambiar su disponibilidad');
    }
    return this.uow.run(async () => {
      const antes = await this.repo.buscarPorId(tecnicoId);
      if (!antes) throw new NotFoundError('Técnico');
      if (antes.disponible === disponible) return antes;
      await this.repo.cambiarDisponibilidad(tecnicoId, disponible);
      const despues = (await this.repo.buscarPorId(tecnicoId))!;
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'tecnicos',
        entidadId: tecnicoId,
        accion: 'CAMBIAR_DISPONIBILIDAD',
        antes: { disponible: antes.disponible },
        despues: { disponible: despues.disponible },
        ip: ctx.ip,
      });
      return despues;
    });
  }

  private async validarCedula(cedula: string, exceptoId?: number): Promise<void> {
    if (!cedulaValida(cedula)) throw ValidationError.campo('cedula', 'Cédula ecuatoriana inválida');
    if (await this.repo.existeCedula(cedula, exceptoId)) throw new ConflictError('Ya existe un técnico con esa cédula');
  }

  private async validarEspecialidades(ids: number[]): Promise<void> {
    if (ids.length === 0 || !(await this.repo.especialidadesValidas(ids))) {
      throw ValidationError.campo('especialidades', 'Indique al menos una especialidad activa válida');
    }
  }
}

function resumen(t: Tecnico) {
  return {
    nombre: t.nombre,
    email: t.email,
    cedula: t.cedula,
    disponible: t.disponible,
    max_solicitudes_activas: t.max_solicitudes_activas,
    activo: t.activo,
    especialidades: t.especialidades.map((e) => e.id),
  };
}
