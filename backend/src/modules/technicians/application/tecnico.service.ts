import type { AuditLogger } from '../../../shared/application/ports.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ForbiddenError, NotFoundError } from '../../../shared/domain/errors.js';
import { puedeVerTecnico } from '../domain/acceso-tecnico.js';
import type { Tecnico, TecnicoRepository } from '../domain/tecnico.types.js';

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

/** Casos de uso del técnico sobre su propia ficha. */
export class TecnicoService {
  constructor(
    private readonly repo: TecnicoRepository,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
  ) {}

  async obtener(id: number, actor: AuthUser): Promise<Tecnico> {
    if (!puedeVerTecnico(actor, id)) throw new ForbiddenError('Solo puede consultar su propia ficha de técnico');
    const tecnico = await this.repo.buscarPorId(id);
    if (!tecnico) throw new NotFoundError('Técnico');
    return tecnico;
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
}
