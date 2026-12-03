import React from 'react';

/**
 * Barra de progreso (DS · Átomos · Barra de progreso).
 * Tono "rol" por defecto; alerta, error o pausa para estados.
 */
export interface ProgresoProps {
  /** Valor entre 0 y 1. */
  valor: number;
  tono?: 'rol' | 'alerta' | 'error' | 'pausa';
  etiqueta: string;
}

export const Progreso: React.FC<ProgresoProps> = ({ valor, tono = 'rol', etiqueta }) => {
  const porcentaje = Math.round(Math.min(Math.max(valor, 0), 1) * 100);
  return (
    <div
      className={tono === 'rol' ? 'progreso' : `progreso progreso--${tono}`}
      role="progressbar"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={porcentaje}
    >
      <div className="progreso__valor" style={{ width: `${porcentaje}%` }} />
    </div>
  );
};
