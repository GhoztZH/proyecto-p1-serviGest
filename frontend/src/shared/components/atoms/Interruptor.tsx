import React from 'react';

/**
 * Interruptor (DS · Átomos · Interruptor): Activo / Inactivo.
 * Usa el color del rol cuando está activo.
 */
export interface InterruptorProps {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  /** Nombre accesible: describe qué se activa. */
  etiqueta: string;
  disabled?: boolean;
  id?: string;
}

export const Interruptor: React.FC<InterruptorProps> = ({ activo, alCambiar, etiqueta, disabled, id }) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={activo}
    aria-label={etiqueta}
    className="interruptor"
    disabled={disabled}
    onClick={() => alCambiar(!activo)}
  />
);
