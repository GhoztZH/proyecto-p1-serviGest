import React from 'react';
import { Construction } from 'lucide-react';
import { EncabezadoPagina } from './EncabezadoPagina.js';
import { Tarjeta } from './Tarjeta.js';

/**
 * Marcador de lugar para una pantalla que aún no está implementada.
 * Al integrar tu módulo, reemplaza la ruta en App.tsx por tu página.
 */
export interface ModuloPendienteProps {
  titulo: string;
  descripcion: string;
  /** Código de las pantallas en Figma (p. ej. "A7 · CO6"). */
  pantallas?: string;
  /** Integrante responsable; vacío si aún no tiene responsable. */
  integrante?: number;
}

export const ModuloPendiente: React.FC<ModuloPendienteProps> = ({ titulo, descripcion, pantallas, integrante }) => (
  <>
    <EncabezadoPagina titulo={titulo} subtitulo={descripcion} />
    <Tarjeta>
      <div className="estado-vacio">
        <Construction aria-hidden="true" />
        <span className="titulo-tarjeta">Pantalla en construcción</span>
        <span>
          {integrante ? `Módulo a cargo del Integrante ${integrante}.` : 'Pantalla sin responsable asignado todavía.'}
          {pantallas ? ` Diseño en Figma: ${pantallas}.` : ''}
        </span>
      </div>
    </Tarjeta>
  </>
);
