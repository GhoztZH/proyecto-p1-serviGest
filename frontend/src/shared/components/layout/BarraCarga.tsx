import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cargaGlobal } from '../../api/cargaGlobal.js';

/** No se muestra si la carga dura menos que esto: evita el destello en respuestas casi instantáneas. */
export const RETARDO_MS = 150;
/** Una vez visible, permanece al menos este tiempo para que se perciba como una transición y no como un parpadeo. */
export const MINIMO_MS = 350;

/**
 * Barra de progreso fina en el borde superior (DS · Barra de carga). Se activa sola mientras haya
 * peticiones HTTP en curso (ver `cargaGlobal`), en cualquier pantalla.
 */
export const BarraCarga: React.FC = () => {
  const activo = useSyncExternalStore(cargaGlobal.suscribir, cargaGlobal.hayActividad, () => false);
  const [visible, setVisible] = useState(false);
  const desde = useRef(0);

  useEffect(() => {
    if (activo) {
      // Ya visible: no se reprograma (reiniciaría el tiempo mínimo de permanencia).
      if (visible) return;
      const t = setTimeout(() => {
        desde.current = Date.now();
        setVisible(true);
      }, RETARDO_MS);
      return () => clearTimeout(t);
    }
    if (!visible) return;
    const restante = Math.max(0, MINIMO_MS - (Date.now() - desde.current));
    const t = setTimeout(() => setVisible(false), restante);
    return () => clearTimeout(t);
  }, [activo, visible]);

  if (!visible) return null;
  return (
    <div className="barra-carga" role="progressbar" aria-label="Cargando datos" aria-busy="true">
      <div className="barra-carga__valor" />
    </div>
  );
};
