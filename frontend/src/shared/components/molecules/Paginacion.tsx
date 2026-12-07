import React from 'react';
import { Button } from '../atoms/Button.js';

/** Pie de tabla: "Mostrando X de Y" + Anterior / Siguiente. */
export interface PaginacionProps {
  pagina: number;
  totalPaginas: number;
  mostrando: number;
  total: number;
  /** Texto tras el total, por ejemplo "usuarios" o "por aprobar". */
  sufijo?: string;
  alCambiar: (pagina: number) => void;
  /** Oculta el pie (p. ej. durante la primera carga, para no mostrar "Mostrando 0 de 0"). */
  ocultar?: boolean;
}

export const Paginacion: React.FC<PaginacionProps> = ({ pagina, totalPaginas, mostrando, total, sufijo, alCambiar, ocultar }) =>
  ocultar ? null : (
  <div className="paginacion">
    <span className="nota">
      Mostrando {mostrando} de {total}
      {sufijo ? ` ${sufijo}` : ''}
      {totalPaginas > 1 ? ` · página ${pagina} de ${totalPaginas}` : ''}
    </span>
    <div className="fila">
      <Button variant="ghost" disabled={pagina <= 1} onClick={() => alCambiar(pagina - 1)}>
        Anterior
      </Button>
      <Button variant="secondary" disabled={pagina >= totalPaginas} onClick={() => alCambiar(pagina + 1)}>
        Siguiente
      </Button>
    </div>
  </div>
);
