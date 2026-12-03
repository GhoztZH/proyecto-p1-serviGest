import React from 'react';

/**
 * Tarjeta (DS · Organismos · Tarjeta): superficie con borde, radio lg y relleno lg.
 * Sin sombra: las sombras son solo para elementos que flotan.
 */
export interface TarjetaProps {
  titulo?: React.ReactNode;
  /** Contenido a la derecha del título (enlace, badge, nota). */
  extra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'aside';
}

export const Tarjeta: React.FC<TarjetaProps> = ({ titulo, extra, children, className, as: Etiqueta = 'section' }) => (
  <Etiqueta className={['tarjeta', className].filter(Boolean).join(' ')}>
    {(titulo || extra) && (
      <div className="tarjeta__cabecera">
        {titulo && <h2 className="titulo-tarjeta">{titulo}</h2>}
        {extra}
      </div>
    )}
    {children}
  </Etiqueta>
);
