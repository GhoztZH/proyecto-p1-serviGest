import React from 'react';

/**
 * Badge del sistema de diseño (DS · Átomos · Badge).
 *
 * Tonos:
 * - neutral: dato informativo o estado sin alerta (Registrada, Asignada, Cerrada).
 * - role: identidad del rol activo (rol de un usuario). No lo uses para estados.
 * - success: correcto o resuelto.
 * - warning: requiere atención (pendiente de información, por vencer).
 * - danger: error, vencido o cancelado.
 */
export type BadgeTone = 'neutral' | 'role' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  title?: string;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', children, title }) => (
  <span className={`badge badge--${tone}`} title={title}>
    {children}
  </span>
);
