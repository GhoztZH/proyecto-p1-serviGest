import React from 'react';
import { Spinner } from './Spinner.js';
import { Link, type LinkProps } from 'react-router-dom';

/**
 * Botón del sistema de diseño (DS · Átomos · Botón).
 *
 * - primary: acción principal. Uno solo por vista o bloque de formulario.
 * - secondary: acción alternativa (borde del color del rol).
 * - ghost: acción de bajo peso (Cancelar, Anterior).
 * - danger: acción destructiva (Rechazar, Cancelar solicitud).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface EstiloBoton {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Ocupa todo el ancho del contenedor. */
  bloque?: boolean;
}

export function clasesBoton({ variant = 'primary', size = 'md', bloque = false }: EstiloBoton, extra?: string): string {
  return ['btn', `btn--${variant}`, size !== 'md' && `btn--${size}`, bloque && 'btn--bloque', extra]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, EstiloBoton {
  children: React.ReactNode;
  /** Acción en curso: muestra un spinner, deshabilita el botón y lo marca como ocupado. */
  cargando?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ variant, size, bloque, className, type = 'button', children, cargando = false, disabled, ...props }) => (
  <button type={type} className={clasesBoton({ variant, size, bloque }, className)} disabled={disabled || cargando} aria-busy={cargando || undefined} {...props}>
    {cargando && <Spinner tamano={14} etiqueta="Procesando" />}
    {children}
  </button>
);

export interface ButtonLinkProps extends LinkProps, EstiloBoton {
  children: React.ReactNode;
}

/** Enlace de navegación con aspecto de botón. */
export const ButtonLink: React.FC<ButtonLinkProps> = ({ variant, size, bloque, className, children, ...props }) => (
  <Link className={clasesBoton({ variant, size, bloque }, className)} {...props}>
    {children}
  </Link>
);
