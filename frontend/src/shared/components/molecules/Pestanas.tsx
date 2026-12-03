import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Grupo de pestañas (DS · Organismos · Grupo de pestañas).
 * Cada pestaña puede cambiar una vista local (valor) o navegar a otra ruta (href).
 * El contador es opcional: muéstralo solo si la API lo entrega.
 */
export interface Pestana {
  valor: string;
  texto: string;
  contador?: number | null;
  /** Si se indica, la pestaña navega a esa ruta en lugar de cambiar la vista. */
  href?: string;
}

export interface PestanasProps {
  pestanas: Pestana[];
  activa: string;
  alCambiar?: (valor: string) => void;
  etiqueta: string;
}

export const Pestanas: React.FC<PestanasProps> = ({ pestanas, activa, alCambiar, etiqueta }) => (
  <div className="pestanas" role="tablist" aria-label={etiqueta}>
    {pestanas.map((p) => {
      const esActiva = p.valor === activa;
      const clase = esActiva ? 'pestana pestana--activa' : 'pestana';
      const texto = p.contador == null ? p.texto : `${p.texto} (${p.contador})`;
      if (p.href) {
        return (
          <Link key={p.valor} to={p.href} className={clase} role="tab" aria-selected={esActiva}>
            {texto}
          </Link>
        );
      }
      return (
        <button key={p.valor} type="button" className={clase} role="tab" aria-selected={esActiva} onClick={() => alCambiar?.(p.valor)}>
          {texto}
        </button>
      );
    })}
  </div>
);
