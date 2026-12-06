import type { EventoSolicitud } from '../../../shared/application/ports.js';
import type { Destinatarios, NotificacionNueva } from '../domain/notificacion.types.js';

const NOMBRE_ESTADO: Record<string, string> = {
  REGISTRADA: 'Registrada',
  APROBADA: 'Aprobada',
  ASIGNADA: 'Asignada',
  EN_PROCESO: 'En proceso',
  PENDIENTE_INFO: 'Pendiente de información',
  RESUELTA: 'Resuelta',
  CERRADA: 'Cerrada',
  CANCELADA: 'Cancelada',
};
const nombreEstado = (codigo: string) => NOMBRE_ESTADO[codigo] ?? codigo;

/** Quita nulos y duplicados, y excluye a quien generó el evento (nadie se notifica a sí mismo). */
export function sinActor(actorId: number, ids: Array<number | null>): number[] {
  return [...new Set(ids.filter((id): id is number => id !== null && id !== actorId))];
}

/**
 * Regla de negocio: a quién y qué se avisa por cada evento de una solicitud.
 * - REGISTRO: equipo de gestión · REAPERTURA: técnico y gestión
 * - CAMBIO_ESTADO: cliente y técnico (y gestión si se resuelve o cancela)
 * - ASIGNACION: técnico y cliente · REASIGNACION: técnico nuevo, anterior y cliente
 * - COMENTARIO y ADJUNTO: cliente y técnico
 */
export function construirNotificaciones(evento: EventoSolicitud, dest: Destinatarios): NotificacionNueva[] {
  const { solicitud, actorId, actorNombre, tipo } = evento;
  const codigo = solicitud.codigo;
  const base = { tipo, solicitudId: solicitud.id };

  const para = (ids: number[], titulo: string, mensaje: string): NotificacionNueva[] =>
    ids.map((usuarioId) => ({ ...base, usuarioId, titulo, mensaje }));

  switch (tipo) {
    case 'REGISTRO':
      return para(sinActor(actorId, dest.gestion), 'Nueva solicitud', `${actorNombre} registró ${codigo}: ${solicitud.titulo}`);
    case 'CAMBIO_ESTADO': {
      const cierre = solicitud.estado === 'RESUELTA' || solicitud.estado === 'CANCELADA';
      const ids = sinActor(actorId, [dest.cliente, dest.tecnico, ...(cierre ? dest.gestion : [])]);
      return para(ids, `Solicitud ${nombreEstado(solicitud.estado).toLowerCase()}`, `${codigo} pasó a «${nombreEstado(solicitud.estado)}» por ${actorNombre}`);
    }
    case 'ASIGNACION':
      return para(sinActor(actorId, [dest.tecnico, dest.cliente]), 'Técnico asignado', `${codigo} fue asignada por ${actorNombre}`);
    case 'REASIGNACION': {
      const nuevo = para(sinActor(actorId, [dest.tecnico, dest.cliente]), 'Solicitud reasignada', `${codigo} fue reasignada por ${actorNombre}`);
      const anterior = dest.tecnicoAnterior !== dest.tecnico
        ? para(sinActor(actorId, [dest.tecnicoAnterior]), 'Solicitud reasignada', `${codigo} ya no está a tu cargo`)
        : [];
      return [...nuevo, ...anterior];
    }
    case 'COMENTARIO':
      return para(sinActor(actorId, [dest.cliente, dest.tecnico]), 'Nuevo comentario', `${actorNombre} comentó en ${codigo}`);
    case 'ADJUNTO':
      return para(sinActor(actorId, [dest.cliente, dest.tecnico]), 'Nuevo adjunto', `${actorNombre} adjuntó archivos en ${codigo}`);
    case 'REAPERTURA':
      return para(sinActor(actorId, [dest.tecnico, ...dest.gestion]), 'Solicitud reabierta', `${actorNombre} reabrió ${codigo}`);
    default:
      return [];
  }
}
