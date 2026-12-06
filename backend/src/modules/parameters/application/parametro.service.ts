import type { AuditLogger, ParametrosOperativos } from '../../../shared/application/ports.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { NotFoundError, ValidationError } from '../../../shared/domain/errors.js';
import { PARAMETROS_CONOCIDOS, definicionDe, motivoValorInvalido, type Parametro, type ParametroRepository } from '../domain/parametro.types.js';

export interface Contexto {
  actor: AuthUser;
  ip?: string | null;
}

/** Parámetros operativos. También implementa `ParametrosOperativos`, que consume el módulo de solicitudes. */
export class ParametroService implements ParametrosOperativos {
  constructor(
    private readonly repo: ParametroRepository,
    private readonly audit: AuditLogger,
    private readonly uow: UnitOfWork,
  ) {}

  /** Lista los parámetros conocidos con su valor vigente (el guardado o el valor por defecto). */
  async listar(): Promise<Parametro[]> {
    const guardados = new Map((await this.repo.listar()).map((p) => [p.clave, p]));
    return PARAMETROS_CONOCIDOS.map((d) => {
      const guardado = guardados.get(d.clave);
      return { clave: d.clave, valor: guardado?.valor ?? String(d.porDefecto), descripcion: guardado?.descripcion ?? d.descripcion, updated_at: guardado?.updated_at ?? null };
    });
  }

  async actualizar(clave: string, valor: string, ctx: Contexto): Promise<Parametro> {
    const definicion = definicionDe(clave);
    if (!definicion) throw new NotFoundError('Parámetro');
    const motivo = motivoValorInvalido(definicion, valor);
    if (motivo) throw ValidationError.campo('valor', motivo);

    return this.uow.run(async () => {
      const antes = await this.repo.buscar(clave);
      const limpio = String(Number(valor));
      await this.repo.guardar(clave, limpio, antes?.descripcion ?? definicion.descripcion);
      await this.audit.registrar({
        usuarioId: ctx.actor.id,
        entidad: 'parametros',
        entidadId: clave,
        accion: 'ACTUALIZAR',
        antes: { valor: antes?.valor ?? String(definicion.porDefecto) },
        despues: { valor: limpio },
        ip: ctx.ip,
      });
      return (await this.repo.buscar(clave))!;
    });
  }

  async numero(clave: string, porDefecto: number): Promise<number> {
    const guardado = await this.repo.buscar(clave);
    const valor = Number(guardado?.valor);
    return guardado && Number.isFinite(valor) ? valor : porDefecto;
  }
}
