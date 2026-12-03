import { BusinessRuleError, ValidationError } from '../../../../shared/domain/errors.js';
import { ESTADOS_ASIGNABLES, type Estado } from '../../../../shared/domain/estados.js';
import type { TecnicoAsignacionInfo } from '../interfaces/solicitud.repository.js';

export const MIN_MOTIVO_REASIGNACION = 10;

export function validarEstadoAsignable(estado: Estado): void {
  if (!ESTADOS_ASIGNABLES.includes(estado)) {
    throw new BusinessRuleError(`No se puede asignar un técnico cuando la solicitud está en estado ${estado}`);
  }
}

export function validarMotivoReasignacion(estadoActual: Estado, motivo?: string | null): string | null {
  const limpio = motivo?.trim() ?? '';
  if (estadoActual !== 'APROBADA') {
    if (limpio.length < MIN_MOTIVO_REASIGNACION) {
      throw ValidationError.campo(
        'motivo',
        `Para reasignar un técnico indique el motivo (mínimo ${MIN_MOTIVO_REASIGNACION} caracteres)`,
      );
    }
    return limpio;
  }
  return limpio || null;
}

export function evaluarElegibilidadTecnico(
  tecnico: TecnicoAsignacionInfo,
  especialidadId: number,
): { elegible: boolean; motivos: string[] } {
  const motivos: string[] = [];
  if (!tecnico.activo) motivos.push('El técnico no está activo');
  if (!tecnico.disponible) motivos.push('El técnico no está disponible');
  if (!tecnico.especialidades.includes(especialidadId)) {
    motivos.push('El técnico no tiene la especialidad requerida por la categoría');
  }
  if (tecnico.carga_actual >= tecnico.max_solicitudes_activas) {
    motivos.push(`El técnico alcanzó su límite de solicitudes activas (${tecnico.max_solicitudes_activas})`);
  }
  return { elegible: motivos.length === 0, motivos };
}
