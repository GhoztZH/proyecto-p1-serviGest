import React, { useEffect, useMemo, useState } from 'react';
import { RegionCargando, SkeletonKpis, SkeletonTarjeta } from '../../../shared/components/atoms/Skeleton.js';
import { Link, useNavigate } from 'react-router-dom';
import { Prioridad } from '../../../shared/components/atoms/Prioridad.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { PlazoBadge } from '../../requests/components/EstadoSolicitud.js';
import { solicitudService } from '../../requests/services/solicitud.service.js';
import type { Pagina, Solicitud } from '../../requests/types/solicitud.types.js';
import { Distribucion, KpiTarjeta, textoPorcentaje, tonoEstado } from '../components/Indicadores.js';
import { useIndicadores } from '../hooks/useIndicadores.js';
import { rangoUltimosDias } from '../services/dashboard.service.js';
import '../dashboard.css';

/** CO1 · Dashboard operativo del coordinador: la cola del día y el pulso de los últimos 30 días. */
export const DashboardOperativoPage: React.FC = () => {
  const navigate = useNavigate();
  const rango = useMemo(() => rangoUltimosDias(30), []);
  const { datos, error } = useIndicadores(rango);
  const [porAprobar, setPorAprobar] = useState<Pagina<Solicitud> | null>(null);
  const [urgentes, setUrgentes] = useState<Solicitud[]>([]);

  useEffect(() => {
    solicitudService.listar({ estado: 'REGISTRADA', orden: 'vencimiento', limit: 5, page: 1 }).then(setPorAprobar).catch(() => setPorAprobar(null));
    solicitudService
      .listar({ estado: 'REGISTRADA,APROBADA,ASIGNADA,EN_PROCESO,PENDIENTE_INFO', vencimiento: 'vencida', orden: 'vencimiento', limit: 5, page: 1 })
      .then((p) => setUrgentes(p.data))
      .catch(() => setUrgentes([]));
  }, []);

  const encabezado = <EncabezadoPagina titulo="Dashboard" subtitulo="Cola del día y estado operativo de los últimos 30 días" />;
  if (error) return <>{encabezado}<Aviso tono="error">{error}</Aviso></>;
  if (!datos) {
    return (
      <>
        {encabezado}
        <RegionCargando texto="Cargando indicadores…" className="pila">
          <SkeletonKpis />
          <div className="rejilla-2">
            <SkeletonTarjeta lineas={5} />
            <SkeletonTarjeta lineas={5} />
          </div>
          <SkeletonTarjeta lineas={4} />
        </RegionCargando>
      </>
    );
  }

  const { resumen, vencimientos, cumplimiento } = datos;
  const fila = (s: Solicitud, extra: React.ReactNode) => (
    <tr key={s.id} className="tabla__fila--interactiva" onClick={() => navigate(`/requests/${s.id}`)}>
      <td className="tabla__codigo">{s.codigo}</td>
      <td className="tabla__principal">
        <Link to={`/requests/${s.id}`} className="tabla__enlace" onClick={(e) => e.stopPropagation()}>{s.titulo}</Link>
      </td>
      <td><Prioridad codigo={s.prioridad} /></td>
      <td>{extra}</td>
    </tr>
  );
  const cabecera = (
    <thead>
      <tr><th scope="col">Código</th><th scope="col">Solicitud</th><th scope="col">Prioridad</th><th scope="col">Plazo</th></tr>
    </thead>
  );

  return (
    <>
      {encabezado}
      <div className="pila">
        {vencimientos.vencidas > 0 && (
          <Aviso tono="alerta" titulo={vencimientos.vencidas === 1 ? '1 solicitud vencida' : `${vencimientos.vencidas} solicitudes vencidas`}>
            Requieren atención inmediata del equipo.
          </Aviso>
        )}
        <div className="reportes__kpis">
          <KpiTarjeta etiqueta="Por aprobar" cifra={porAprobar?.meta.total ?? '—'} detalle="Registradas sin revisar" />
          <KpiTarjeta etiqueta="Abiertas" cifra={resumen.abiertas} detalle={`${vencimientos.por_vencer} por vencer`} />
          <KpiTarjeta etiqueta="Vencidas" cifra={vencimientos.vencidas} detalle="Fuera de plazo" />
          <KpiTarjeta etiqueta="Cumplimiento" cifra={textoPorcentaje(cumplimiento.porcentaje)} detalle="Resueltas dentro de plazo" />
        </div>

        <div className="rejilla-2">
          <Tarjeta titulo="Por aprobar" extra={<Link className="enlace" to="/requests">Ver bandeja</Link>}>
            <div className="tabla-contenedor">
              <table className="tabla">
                {cabecera}
                <tbody>
                  {!porAprobar || porAprobar.data.length === 0 ? (
                    <tr><td colSpan={4} className="tabla__vacia">No hay solicitudes por aprobar.</td></tr>
                  ) : (
                    porAprobar.data.map((s) => fila(s, <PlazoBadge solicitud={s} />))
                  )}
                </tbody>
              </table>
            </div>
          </Tarjeta>
          <Tarjeta titulo="Vencidas">
            <div className="tabla-contenedor">
              <table className="tabla">
                {cabecera}
                <tbody>
                  {urgentes.length === 0 ? (
                    <tr><td colSpan={4} className="tabla__vacia">Nada vencido.</td></tr>
                  ) : (
                    urgentes.map((s) => fila(s, <PlazoBadge solicitud={s} />))
                  )}
                </tbody>
              </table>
            </div>
          </Tarjeta>
        </div>

        <Distribucion titulo="Solicitudes por estado" filas={datos.porEstado} tono={tonoEstado} />
      </div>
    </>
  );
};
