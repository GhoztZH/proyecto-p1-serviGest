import { esGestion, type AuthUser } from '../../../../shared/domain/auth-user.js';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../../../shared/domain/errors.js';
import type { SolicitudVista } from '../../domain/entities/solicitud.js';
import type {
  AsignacionRepository,
  TecnicoAsignacionReader,
  TecnicoSugerido,
} from '../../domain/interfaces/solicitud.repository.js';
import {
  evaluarElegibilidadTecnico,
  validarEstadoAsignable,
  validarMotivoReasignacion,
} from '../../domain/rules/asignacion.js';
import { aVista, resumenEvento, umbralPorVencer, type SolicitudDeps } from '../dto/solicitud.dto.js';
import { cargarVisible } from './consultar-solicitudes.js';

export interface AsignarTecnicoEntrada {
  tecnico_id: number;
  motivo?: string | null;
}

export class AsignarTecnicoUseCase {
  constructor(
    private readonly deps: SolicitudDeps,
    private readonly asignaciones: AsignacionRepository,
    private readonly tecnicos: TecnicoAsignacionReader,
  ) {}

  async execute(user: AuthUser, solicitudId: number, entrada: AsignarTecnicoEntrada): Promise<SolicitudVista> {
    if (!esGestion(user)) {
      throw new ForbiddenError('Solo un administrador o coordinador puede asignar técnicos');
    }

    const { repo, historial, eventos, uow, clock, parametros } = this.deps;

    return uow.run(async () => {
      const actual = await cargarVisible(this.deps, user, solicitudId, true);
      validarEstadoAsignable(actual.estado);

      const esReasignacion = actual.estado !== 'APROBADA';
      const motivo = validarMotivoReasignacion(actual.estado, entrada.motivo);

      const tecnico = await this.tecnicos.buscarParaAsignacion(entrada.tecnico_id);
      if (!tecnico) throw new NotFoundError('Técnico');

      if (esReasignacion && actual.tecnico_id === tecnico.id) {
        throw new BusinessRuleError('La solicitud ya se encuentra asignada a ese técnico');
      }

      const { elegible, motivos } = evaluarElegibilidadTecnico(tecnico, actual.especialidad_id);
      if (!elegible) {
        throw new BusinessRuleError('El técnico no cumple las condiciones de asignación', { motivos });
      }

      const ahora = clock.now();
      if (esReasignacion) {
        await this.asignaciones.cerrarActiva(solicitudId, ahora);
      }

      await this.asignaciones.crear({
        solicitudId,
        tecnicoId: tecnico.id,
        asignadoPor: user.id,
        motivo,
        fechaAsignacion: ahora,
      });

      const nuevoEstado = actual.estado === 'APROBADA' ? 'ASIGNADA' : actual.estado;
      await repo.actualizar(solicitudId, {
        estado: nuevoEstado,
        tecnicoId: tecnico.id,
      });

      const actualizada = (await repo.buscar(solicitudId))!;

      await historial.registrar({
        solicitudId,
        usuarioId: user.id,
        accion: esReasignacion ? 'REASIGNACION' : 'ASIGNACION',
        estadoAnterior: actual.estado,
        estadoNuevo: nuevoEstado,
        comentario: motivo,
        detalle: {
          tecnico_id: tecnico.id,
          tecnico_nombre: tecnico.nombre,
          tecnico_anterior_id: actual.tecnico_id,
        },
      });

      await eventos.publicar({
        tipo: esReasignacion ? 'REASIGNACION' : 'ASIGNACION',
        actorId: user.id,
        actorNombre: user.nombre,
        solicitud: resumenEvento(actualizada),
        estadoAnterior: actual.estado,
        tecnicoAnteriorId: actual.tecnico_id,
        comentario: motivo,
      });

      return aVista(actualizada, ahora, await umbralPorVencer(parametros));
    });
  }
}

export class SugerirTecnicosUseCase {
  constructor(
    private readonly deps: SolicitudDeps,
    private readonly tecnicos: TecnicoAsignacionReader,
  ) {}

  async execute(user: AuthUser, solicitudId: number): Promise<TecnicoSugerido[]> {
    if (!esGestion(user)) {
      throw new ForbiddenError('Solo un administrador o coordinador puede consultar técnicos sugeridos');
    }

    const solicitud = await cargarVisible(this.deps, user, solicitudId);
    const candidatos = await this.tecnicos.listarPorEspecialidad(solicitud.especialidad_id);

    return candidatos
      .map((t) => {
        const { elegible, motivos } = evaluarElegibilidadTecnico(t, solicitud.especialidad_id);
        return {
          id: t.id,
          nombre: t.nombre,
          carga_actual: t.carga_actual,
          max_solicitudes_activas: t.max_solicitudes_activas,
          disponible: t.disponible,
          elegible,
          motivos,
        };
      })
      .sort((a, b) => {
        if (a.elegible !== b.elegible) return a.elegible ? -1 : 1;
        return a.carga_actual - b.carga_actual;
      });
  }
}
