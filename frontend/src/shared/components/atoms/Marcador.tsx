import React from 'react';
import { Clock } from 'lucide-react';

/**
 * Marcador ligero para un elemento del diseño que todavía no tiene datos en la API
 * o que pertenece al módulo de otro integrante. No simula datos: solo avisa que falta.
 *
 * Ejemplo: <Marcador titulo="Contador de notificaciones: módulo notifications (Integrante 4)" />
 */
export interface MarcadorProps {
  /** Explicación completa (se muestra al pasar el cursor). */
  titulo: string;
  texto?: string;
}

export const Marcador: React.FC<MarcadorProps> = ({ titulo, texto = 'Pendiente' }) => (
  <span className="marcador" title={titulo}>
    <Clock aria-hidden="true" />
    {texto}
    <span className="solo-lectores">: {titulo}</span>
  </span>
);
