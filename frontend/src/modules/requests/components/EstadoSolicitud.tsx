import React from 'react';
import { Badge, type BadgeTone } from '../../../shared/components/atoms/Badge.js';
import type { Rol } from '../../../shared/types/api.js';
import type { Estado, Solicitud } from '../types/solicitud.types.js';

/**
 * Estado y plazo de una solicitud con los tonos del sistema de diseño.
 * El color de estado solo marca estados (neutro, alerta, correcto, error); nunca el color del rol.
 */
export const NOMBRE_ESTADO: Record<Estado, string> = {
  REGISTRADA: 'Registrada',
  APROBADA: 'Aprobada',
  ASIGNADA: 'Asignada',
  EN_PROCESO: 'En proceso',
  PENDIENTE_INFO: 'Pendiente de información',
  RESUELTA: 'Resuelta',
  CERRADA: 'Cerrada',
  CANCELADA: 'Cancelada',
};

const TONO_ESTADO: Record<Estado, BadgeTone> = {
  REGISTRADA: 'neutral',
  APROBADA: 'neutral',
  ASIGNADA: 'neutral',
  EN_PROCESO: 'neutral',
  PENDIENTE_INFO: 'warning',
  RESUELTA: 'success',
  CERRADA: 'neutral',
  CANCELADA: 'danger',
};

/** Nombre del estado visto por cada rol (al cliente se le dice qué se espera de él). */
export function nombreEstado(estado: Estado, rol?: Rol | null): string {
  if (estado === 'PENDIENTE_INFO') return rol === 'CLIENTE' ? 'Falta tu respuesta' : 'Pendiente info';
  return NOMBRE_ESTADO[estado] ?? estado;
}

export const EstadoBadge: React.FC<{ estado: Estado; rol?: Rol | null }> = ({ estado, rol }) => (
  <Badge tone={TONO_ESTADO[estado] ?? 'neutral'}>{nombreEstado(estado, rol)}</Badge>
);

/** "20 h" o "3 días" según el tamaño. */
export function duracion(horas: number): string {
  const h = Math.abs(horas);
  if (h < 1) return 'menos de 1 h';
  if (h < 48) return `${Math.round(h)} h`;
  return `${Math.round(h / 24)} días`;
}

export interface InfoPlazo {
  texto: string;
  tono: BadgeTone;
}

/** Plazo calculado por el backend (estado_plazo + horas_restantes). */
export function infoPlazo(s: Pick<Solicitud, 'estado_plazo' | 'horas_restantes'>): InfoPlazo {
  switch (s.estado_plazo) {
    case 'A_TIEMPO':
      return { texto: `Vence en ${duracion(s.horas_restantes)}`, tono: 'success' };
    case 'POR_VENCER':
      return { texto: `Vence en ${duracion(s.horas_restantes)}`, tono: 'warning' };
    case 'VENCIDA':
      return { texto: `Vencida hace ${duracion(s.horas_restantes)}`, tono: 'danger' };
    case 'CUMPLIDA':
      return { texto: 'Dentro del plazo', tono: 'success' };
    case 'INCUMPLIDA':
      return { texto: 'Fuera de plazo', tono: 'danger' };
    default:
      return { texto: 'Sin plazo', tono: 'neutral' };
  }
}

export const PlazoBadge: React.FC<{ solicitud: Pick<Solicitud, 'estado_plazo' | 'horas_restantes'> }> = ({ solicitud }) => {
  const { texto, tono } = infoPlazo(solicitud);
  return <Badge tone={tono}>{texto}</Badge>;
};
