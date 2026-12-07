import React from 'react';

/**
 * Indicador circular de carga (DS · Átomos · Spinner), para acciones breves: botones, búsquedas, paneles pequeños.
 * Para pantallas completas usa los esqueletos (`Skeleton`).
 */
export interface SpinnerProps {
  /** Diámetro en px. */
  tamano?: number;
  /** Texto para lectores de pantalla (el spinner no muestra texto). */
  etiqueta?: string;
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ tamano = 16, etiqueta = 'Cargando', className }) => (
  <span
    className={['spinner', className].filter(Boolean).join(' ')}
    role="status"
    aria-label={etiqueta}
    style={{ width: tamano, height: tamano }}
  />
);

/** Fila con spinner y mensaje, para estados de carga cortos dentro de un panel. */
export const CargandoEnLinea: React.FC<{ texto?: string }> = ({ texto = 'Cargando…' }) => (
  <p className="cargando-en-linea nota">
    <Spinner tamano={14} etiqueta={texto} />
    <span aria-hidden="true">{texto}</span>
  </p>
);
