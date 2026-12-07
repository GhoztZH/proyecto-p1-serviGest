import React, { useEffect, useId, useRef, useState } from 'react';
import { RegionCargando, SkeletonLista } from '../../../shared/components/atoms/Skeleton.js';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Button } from '../../../shared/components/atoms/Button.js';
import { useNoLeidas } from '../hooks/useNoLeidas.js';
import { notificacionService, type Notificacion } from '../services/notificacion.service.js';
import { haceCuanto } from '../utils.js';
import puntoNueva from '../assets/punto-nueva.svg';
import puntoLeida from '../assets/punto-leida.svg';
import '../notifications.css';

/** Avisos que muestra el panel rápido (los más recientes). */
export const EN_PANEL = 5;

/** Texto corto de la fila, como en Figma ("Nueva solicitud por aprobar: SG-0142"); el detalle va en la pantalla completa. */
export const textoCorto = (n: Pick<Notificacion, 'titulo' | 'solicitud_codigo'>): string =>
  n.solicitud_codigo ? `${n.titulo}: ${n.solicitud_codigo}` : n.titulo;

/** Fila de notificación (DS · Fila de notificación): el punto de color indica que no se ha leído. */
export const FilaNotificacion: React.FC<{ n: Notificacion; alElegir: (n: Notificacion) => void }> = ({ n, alElegir }) => (
  <li>
    <button type="button" className="fila-notificacion" title={n.mensaje} onClick={() => alElegir(n)}>
      <img className="fila-notificacion__punto" src={n.leida ? puntoLeida : puntoNueva} width={8} height={8} alt="" />
      <span className="fila-notificacion__textos">
        <span className="fila-notificacion__titulo">
          {textoCorto(n)}
          {!n.leida && <span className="solo-lectores"> (sin leer)</span>}
        </span>
        <span className="fila-notificacion__tiempo">{haceCuanto(n.created_at)}</span>
      </span>
    </button>
  </li>
);

/**
 * Campana de la barra superior con su panel flotante (DS · Panel de la campana):
 * últimos avisos, "Marcar todas como leídas" y acceso a la pantalla completa.
 */
export const Campana: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { noLeidas, refrescar } = useNoLeidas();
  const id = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [avisos, setAvisos] = useState<Notificacion[] | null>(null);
  const [error, setError] = useState(false);

  const cargar = () => {
    setError(false);
    notificacionService
      .listar(1, false, EN_PANEL)
      .then((p) => setAvisos(p.data))
      .catch(() => setError(true));
  };

  // Al abrir, trae los avisos más recientes.
  useEffect(() => {
    if (abierto) cargar();
  }, [abierto]);

  // Se cierra al navegar, al pulsar fuera o con Escape (devolviendo el foco a la campana).
  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const elegir = async (n: Notificacion) => {
    if (!n.leida) await notificacionService.marcarLeida(n.id).catch(() => undefined);
    refrescar();
    setAbierto(false);
    navigate(n.solicitud_id ? `/requests/${n.solicitud_id}` : '/notifications');
  };

  const marcarTodas = async () => {
    await notificacionService.marcarTodas().catch(() => undefined);
    refrescar();
    cargar();
  };

  const panelId = `${id}-panel`;
  const etiqueta = noLeidas > 0 ? `Notificaciones: ${noLeidas} sin leer` : 'Notificaciones';

  return (
    <div className="campana" ref={contenedor}>
      <button
        ref={boton}
        type="button"
        className={abierto ? 'boton-icono boton-icono--activo' : 'boton-icono'}
        aria-label={etiqueta}
        title="Notificaciones"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls={abierto ? panelId : undefined}
        onClick={() => setAbierto((a) => !a)}
      >
        <Bell aria-hidden="true" />
        {noLeidas > 0 && <span className="boton-icono__contador" aria-hidden="true">{noLeidas > 99 ? '99+' : noLeidas}</span>}
      </button>

      {abierto && (
        <div className="panel-campana" id={panelId} role="dialog" aria-label="Notificaciones recientes">
          <div className="panel-campana__encabezado">
            <h2 className="titulo-tarjeta">Notificaciones</h2>
            <button type="button" className="enlace" onClick={marcarTodas}>
              Marcar todas como leídas
            </button>
          </div>

          {error ? (
            <p className="nota">No se pudieron cargar los avisos.</p>
          ) : avisos === null ? (
            <RegionCargando texto="Cargando notificaciones…">
              <SkeletonLista filas={4} />
            </RegionCargando>
          ) : avisos.length === 0 ? (
            <p className="nota">No tienes notificaciones.</p>
          ) : (
            <ul className="panel-campana__lista">
              {avisos.map((n) => (
                <FilaNotificacion key={n.id} n={n} alElegir={elegir} />
              ))}
            </ul>
          )}

          <hr className="panel-campana__divisor" />
          <Button variant="ghost" bloque onClick={() => { setAbierto(false); navigate('/notifications'); }}>
            Ver todas las notificaciones
          </Button>
        </div>
      )}
    </div>
  );
};
