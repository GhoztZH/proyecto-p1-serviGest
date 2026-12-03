import React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

/**
 * Aviso (DS · Células · Aviso): Alerta, Error, Correcto e Info.
 * Los estados no dependen solo del color: siempre llevan icono y texto.
 */
export type AvisoTono = 'alerta' | 'error' | 'correcto' | 'info';

const ICONOS: Record<AvisoTono, React.ElementType> = {
  alerta: AlertTriangle,
  error: XCircle,
  correcto: CheckCircle2,
  info: Info,
};

export interface AvisoProps {
  tono?: AvisoTono;
  titulo?: string;
  children?: React.ReactNode;
  /** Acción a la derecha (por ejemplo, un botón). */
  accion?: React.ReactNode;
}

export const Aviso: React.FC<AvisoProps> = ({ tono = 'info', titulo, children, accion }) => {
  const Icono = ICONOS[tono];
  return (
    <div className={`aviso aviso--${tono}`} role={tono === 'error' ? 'alert' : 'status'}>
      <Icono aria-hidden="true" />
      <div className="aviso__cuerpo">
        {titulo && <span className="aviso__titulo">{titulo}</span>}
        {children && <span>{children}</span>}
      </div>
      {accion}
    </div>
  );
};
