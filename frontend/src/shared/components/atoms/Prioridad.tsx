import React from 'react';

/**
 * Prioridad (DS · Átomos · Prioridad): el nivel se lee por el número de barras.
 * Solo "Crítica" lleva color (rojo de error).
 *
 * Acepta el código de la API (BAJA, MEDIA, ALTA, CRITICA) en cualquier caso.
 */
const NIVELES: Record<string, { barras: number; texto: string }> = {
  BAJA: { barras: 1, texto: 'Baja' },
  MEDIA: { barras: 2, texto: 'Media' },
  ALTA: { barras: 3, texto: 'Alta' },
  CRITICA: { barras: 3, texto: 'Crítica' },
};

function normalizar(codigo: string): string {
  return codigo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();
}

export interface PrioridadProps {
  codigo: string;
  /** Texto a mostrar; por defecto el nombre del nivel. */
  texto?: string;
}

export const Prioridad: React.FC<PrioridadProps> = ({ codigo, texto }) => {
  const clave = normalizar(codigo);
  const nivel = NIVELES[clave] ?? { barras: 0, texto: codigo };
  const critica = clave === 'CRITICA';
  return (
    <span className={critica ? 'prioridad prioridad--critica' : 'prioridad'}>
      <span className="prioridad__barras" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= nivel.barras ? 'prioridad__barra prioridad__barra--llena' : 'prioridad__barra'} />
        ))}
      </span>
      {texto ?? nivel.texto}
    </span>
  );
};

export function nombrePrioridad(codigo: string): string {
  return NIVELES[normalizar(codigo)]?.texto ?? codigo;
}
