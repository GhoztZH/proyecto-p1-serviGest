import type { AuditLogger } from '../../../shared/application/ports.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../shared/domain/errors.js';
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

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

/** Catálogos del sistema: todos consultan, solo el ADMIN crea o edita. */
export class CatalogoService {
  constructor(
    private readonly repo: CatalogoRepository,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
  ) {}

  // ---- Especialidades -----------------------------------------------------

  listarEspecialidades(activo?: boolean): Promise<Especialidad[]> {
    return this.repo.listarEspecialidades(activo);
  }

  async crearEspecialidad(datos: { nombre: string; descripcion?: string | null }, ctx: Contexto): Promise<Especialidad> {
    return this.uow.run(async () => {
      const id = await this.repo.crearEspecialidad({ nombre: datos.nombre, descripcion: datos.descripcion ?? null });
      const creada = (await this.repo.buscarEspecialidad(id))!;
      await this.registrar(ctx, 'especialidades', id, 'CREAR', undefined, datos);
      return creada;
    });
  }

  async actualizarEspecialidad(id: number, cambios: EspecialidadDatos, ctx: Contexto): Promise<Especialidad> {
    const antes = await this.repo.buscarEspecialidad(id);
    if (!antes) throw new NotFoundError('Especialidad');
    return this.uow.run(async () => {
      await this.repo.actualizarEspecialidad(id, cambios);
      const despues = (await this.repo.buscarEspecialidad(id))!;
      await this.registrar(ctx, 'especialidades', id, 'ACTUALIZAR', pick(antes), pick(despues));
      return despues;
    });
  }

  async eliminarEspecialidad(id: number, ctx: Contexto): Promise<void> {
    const actual = await this.repo.buscarEspecialidad(id);
    if (!actual) throw new NotFoundError('Especialidad');
    if (actual.total_tecnicos > 0 || actual.total_categorias > 0) {
      throw new ConflictError(
        `La especialidad "${actual.nombre}" tiene ${actual.total_categorias} categorías y ${actual.total_tecnicos} técnicos relacionados. Desactívela en lugar de eliminarla.`,
      );
    }
    await this.uow.run(async () => {
      await this.repo.eliminarEspecialidad(id);
      await this.registrar(ctx, 'especialidades', id, 'ELIMINAR', pick(actual));
    });
  }

  // ---- Categorías ---------------------------------------------------------

  listarCategorias(filtro: { activo?: boolean; especialidad_id?: number }): Promise<Categoria[]> {
    return this.repo.listarCategorias(filtro);
  }

  async crearCategoria(datos: { nombre: string; descripcion?: string | null; especialidad_id: number }, ctx: Contexto): Promise<Categoria> {
    await this.validarEspecialidad(datos.especialidad_id);
    return this.uow.run(async () => {
      const id = await this.repo.crearCategoria({ nombre: datos.nombre, descripcion: datos.descripcion ?? null, especialidad_id: datos.especialidad_id });
      const creada = (await this.repo.buscarCategoria(id))!;
      await this.registrar(ctx, 'categorias_servicio', id, 'CREAR', undefined, datos);
      return creada;
    });
  }

  async actualizarCategoria(id: number, cambios: CategoriaDatos, ctx: Contexto): Promise<Categoria> {
    const antes = await this.repo.buscarCategoria(id);
    if (!antes) throw new NotFoundError('Categoría');
    if (cambios.especialidad_id !== undefined && cambios.especialidad_id !== antes.especialidad_id) {
      await this.validarEspecialidad(cambios.especialidad_id);
    }
    return this.uow.run(async () => {
      await this.repo.actualizarCategoria(id, cambios);
      const despues = (await this.repo.buscarCategoria(id))!;
      await this.registrar(ctx, 'categorias_servicio', id, 'ACTUALIZAR', pickCategoria(antes), pickCategoria(despues));
      return despues;
    });
  }

  async eliminarCategoria(id: number, ctx: Contexto): Promise<void> {
    const actual = await this.repo.buscarCategoria(id);
    if (!actual) throw new NotFoundError('Categoría');
    if (actual.total_solicitudes > 0) {
      throw new ConflictError(
        `La categoría "${actual.nombre}" tiene ${actual.total_solicitudes} solicitudes relacionadas. Desactívela en lugar de eliminarla.`,
      );
    }
    await this.uow.run(async () => {
      await this.repo.eliminarCategoria(id);
      await this.registrar(ctx, 'categorias_servicio', id, 'ELIMINAR', pickCategoria(actual));
    });
  }

  // ---- Prioridades y estados ---------------------------------------------

  listarPrioridades(): Promise<Prioridad[]> {
    return this.repo.listarPrioridades();
  }

  /** El nuevo plazo aplica a solicitudes nuevas; las existentes conservan su fecha límite. */
  async actualizarPrioridad(id: number, cambios: PrioridadCambios, ctx: Contexto): Promise<Prioridad> {
    const antes = await this.repo.buscarPrioridad(id);
    if (!antes) throw new NotFoundError('Prioridad');
    return this.uow.run(async () => {
      await this.repo.actualizarPrioridad(id, cambios);
      const despues = (await this.repo.buscarPrioridad(id))!;
      await this.registrar(
        ctx,
        'prioridades',
        id,
        'ACTUALIZAR',
        { nombre: antes.nombre, horas_plazo: antes.horas_plazo },
        { nombre: despues.nombre, horas_plazo: despues.horas_plazo },
      );
      return despues;
    });
  }

  listarEstados(): Promise<Estado[]> {
    return this.repo.listarEstados();
  }

  private async validarEspecialidad(id: number): Promise<void> {
    const especialidad = await this.repo.buscarEspecialidad(id);
    if (!especialidad || !especialidad.activo) throw ValidationError.campo('especialidad_id', 'Seleccione una especialidad activa');
  }

  private registrar(ctx: Contexto, entidad: string, entidadId: number, accion: string, antes?: unknown, despues?: unknown) {
    return this.audit.registrar({ usuarioId: ctx.actor.id, entidad, entidadId, accion, antes, despues, ip: ctx.ip });
  }
}

const pick = (e: Especialidad) => ({ nombre: e.nombre, descripcion: e.descripcion, activo: e.activo });
const pickCategoria = (c: Categoria) => ({ nombre: c.nombre, descripcion: c.descripcion, especialidad_id: c.especialidad_id, activo: c.activo });
