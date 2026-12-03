import React from 'react';

/**
 * Encabezado de página (DS · Organismos · Encabezado de página).
 * Un solo título de página por pantalla (Título/Página), subtítulo en Nota tenue y acción opcional.
 */
export interface EncabezadoPaginaProps {
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
  acciones?: React.ReactNode;
}

export const EncabezadoPagina: React.FC<EncabezadoPaginaProps> = ({ titulo, subtitulo, acciones }) => (
  <header className="encabezado">
    <div className="encabezado__textos">
      <h1 className="titulo-pagina">{titulo}</h1>
      {subtitulo && <p className="encabezado__subtitulo">{subtitulo}</p>}
    </div>
    {acciones && <div className="encabezado__acciones">{acciones}</div>}
  </header>
);
