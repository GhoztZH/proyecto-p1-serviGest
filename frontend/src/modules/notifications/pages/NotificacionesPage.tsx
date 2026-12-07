import React, { useCallback, useEffect, useState } from 'react';
import { RegionCargando, SkeletonLista } from '../../../shared/components/atoms/Skeleton.js';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { notificacionService, type PaginaNotificaciones } from '../services/notificacion.service.js';

const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });

/** Avisos del usuario autenticado (cualquier rol). */
export const NotificacionesPage: React.FC = () => {
  const [pagina, setPagina] = useState(1);
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);
  const [datos, setDatos] = useState<PaginaNotificaciones | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(
    () =>
      notificacionService
        .listar(pagina, soloNoLeidas)
        .then((d) => { setDatos(d); setError(null); })
        .catch((err) => setError(mensajeDeError(err, 'No se pudieron cargar las notificaciones'))),
    [pagina, soloNoLeidas],
  );

  useEffect(() => { void cargar(); }, [cargar]);

  const accion = (fn: () => Promise<void>) => fn().then(cargar).catch((err) => setError(mensajeDeError(err, 'No se pudo completar la acción')));

  const acciones = (
    <div className="fila">
      <label className="fila">
        <input type="checkbox" checked={soloNoLeidas} onChange={(e) => { setSoloNoLeidas(e.target.checked); setPagina(1); }} />
        <span className="nota">Solo no leídas</span>
      </label>
      <Button variant="secondary" disabled={!datos || datos.noLeidas === 0} onClick={() => accion(notificacionService.marcarTodas)}>
        Marcar todas como leídas
      </Button>
    </div>
  );

  return (
    <>
      <EncabezadoPagina
        titulo="Notificaciones"
        subtitulo={datos ? (datos.noLeidas === 0 ? 'Estás al día' : `${datos.noLeidas} sin leer`) : undefined}
        acciones={acciones}
      />
      {error && <Aviso tono="error">{error}</Aviso>}
      {!error && !datos && (
        <Tarjeta>
          <RegionCargando texto="Cargando notificaciones…">
            <SkeletonLista filas={6} />
          </RegionCargando>
        </Tarjeta>
      )}
      {datos && (
        <Tarjeta className="aparece">
          {datos.data.length === 0 ? (
            <p className="nota">No tienes notificaciones.</p>
          ) : (
            <ul className="pila pila--md" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {datos.data.map((n) => (
                <li key={n.id} className="fila fila--entre">
                  <div className="pila pila--sm">
                    <div className="fila">
                      <strong>{n.titulo}</strong>
                      {!n.leida && <Badge tone="role">Nueva</Badge>}
                    </div>
                    <span>{n.mensaje}</span>
                    <span className="nota">
                      {fechaHora(n.created_at)}
                      {n.solicitud_id && (
                        <> · <Link className="enlace" to={`/requests/${n.solicitud_id}`}>{n.solicitud_codigo ?? `Solicitud #${n.solicitud_id}`}</Link></>
                      )}
                    </span>
                  </div>
                  {!n.leida && (
                    <Button variant="ghost" onClick={() => accion(() => notificacionService.marcarLeida(n.id))}>Marcar como leída</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Paginacion pagina={datos.meta.page} totalPaginas={datos.meta.totalPages} mostrando={datos.data.length} total={datos.meta.total} sufijo="notificaciones" alCambiar={setPagina} />
        </Tarjeta>
      )}
    </>
  );
};
