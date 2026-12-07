import React, { useMemo, useState } from 'react';
import { RegionCargando, SkeletonKpis, SkeletonTarjeta } from '../../../shared/components/atoms/Skeleton.js';
import { Link, useNavigate } from 'react-router-dom';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { EstadoBadge, PlazoBadge } from '../../requests/components/EstadoSolicitud.js';
import { solicitudService } from '../../requests/services/solicitud.service.js';
import type { Solicitud } from '../../requests/types/solicitud.types.js';
import { Distribucion, Evolucion, KpiTarjeta, textoHoras, textoPorcentaje, tonoEstado, tonoPrioridad } from '../components/Indicadores.js';
import { useIndicadores } from '../hooks/useIndicadores.js';
import { rangoUltimosDias } from '../services/dashboard.service.js';
import '../dashboard.css';

const PERIODOS = [
  { dias: 7, texto: 'Últimos 7 días' },
  { dias: 30, texto: 'Últimos 30 días' },
  { dias: 90, texto: 'Últimos 90 días' },
];

/** A1 · Reportes globales del administrador (GET /api/dashboard/indicadores). */
export const ReportesPage: React.FC = () => {
  const navigate = useNavigate();
  const [dias, setDias] = useState(30);
  const rango = useMemo(() => rangoUltimosDias(dias), [dias]);
  const { datos, error, cargando } = useIndicadores(rango);
  const [recientes, setRecientes] = React.useState<Solicitud[]>([]);

  React.useEffect(() => {
    solicitudService.listar({ orden: 'recientes', limit: 6, page: 1 }).then((p) => setRecientes(p.data)).catch(() => setRecientes([]));
  }, []);

  const selector = (
    <select className="control" aria-label="Período del reporte" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
      {PERIODOS.map((p) => (
        <option key={p.dias} value={p.dias}>{p.texto}</option>
      ))}
    </select>
  );
  const encabezado = <EncabezadoPagina titulo="Reportes" subtitulo="Cumplimiento, carga y estado global de las solicitudes" acciones={selector} />;

  if (error) return <>{encabezado}<Aviso tono="error">{error}</Aviso></>;
  if (!datos) {
    return (
      <>
        {encabezado}
        <RegionCargando texto="Cargando reportes…" className="pila">
          <SkeletonKpis />
          <SkeletonTarjeta alto={210} lineas={2} />
          <div className="rejilla-2">
            <SkeletonTarjeta lineas={6} />
            <SkeletonTarjeta lineas={4} />
          </div>
        </RegionCargando>
      </>
    );
  }

  const { resumen, cumplimiento, vencimientos, tiempoResolucion } = datos;
  const terminadas = cumplimiento.aTiempo + cumplimiento.fueraDePlazo;

  return (
    <>
      {encabezado}
      <div className="pila aparece" aria-busy={cargando}>
        <div className="reportes__kpis">
          <KpiTarjeta etiqueta="Solicitudes del período" cifra={resumen.total} detalle={`${resumen.abiertas} abiertas · ${resumen.canceladas} canceladas`} />
          <KpiTarjeta
            etiqueta="Cumplimiento de plazos"
            cifra={textoPorcentaje(cumplimiento.porcentaje)}
            detalle={terminadas > 0 ? `${cumplimiento.aTiempo} a tiempo · ${cumplimiento.fueraDePlazo} fuera de plazo` : 'Sin solicitudes resueltas'}
          />
          <KpiTarjeta etiqueta="Tiempo promedio de resolución" cifra={textoHoras(tiempoResolucion.global)} detalle="Desde el registro hasta la resolución" />
          <KpiTarjeta etiqueta="Vencidas ahora" cifra={vencimientos.vencidas} detalle={`${vencimientos.por_vencer} por vencer`} />
        </div>

        <Evolucion datos={datos.evolucion} />

        <div className="rejilla-2">
          <Distribucion titulo="Solicitudes por estado" filas={datos.porEstado} tono={tonoEstado} />
          <Distribucion titulo="Solicitudes por prioridad" filas={datos.porPrioridad} tono={tonoPrioridad} />
        </div>

        <div className="columnas">
          <Tarjeta titulo="Últimas solicitudes" extra={<Link className="enlace" to="/requests">Ver todas</Link>}>
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Código</th>
                    <th scope="col">Solicitud</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Plazo</th>
                  </tr>
                </thead>
                <tbody>
                  {recientes.length === 0 ? (
                    <tr><td colSpan={4} className="tabla__vacia">Aún no hay solicitudes.</td></tr>
                  ) : (
                    recientes.map((s) => (
                      <tr key={s.id} className="tabla__fila--interactiva" onClick={() => navigate(`/requests/${s.id}`)}>
                        <td className="tabla__codigo">{s.codigo}</td>
                        <td className="tabla__principal">
                          <Link to={`/requests/${s.id}`} className="tabla__enlace" onClick={(e) => e.stopPropagation()}>{s.titulo}</Link>
                        </td>
                        <td><EstadoBadge estado={s.estado} rol="ADMIN" /></td>
                        <td><PlazoBadge solicitud={s} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Tarjeta>

          <Tarjeta titulo="Carga por técnico" extra={<Link className="enlace" to="/technicians">Ver técnicos</Link>}>
            <div className="reportes__barras">
              {datos.cargaPorTecnico.length === 0 && <p className="nota">No hay técnicos registrados.</p>}
              {datos.cargaPorTecnico.map((t) => (
                <div key={t.nombre} className="reportes__barra">
                  <div className="fila-dato">
                    <span className="fila-dato__etiqueta">{t.nombre}</span>
                    <span className="fila-dato__valor">{t.activas}/{t.maximo}</span>
                  </div>
                  <Progreso valor={t.maximo ? t.activas / t.maximo : 0} tono={t.activas >= t.maximo ? 'alerta' : 'rol'} etiqueta={`${t.nombre}: ${t.activas} de ${t.maximo} activas`} />
                  <span className="nota">{t.resueltas} resueltas en el período</span>
                </div>
              ))}
            </div>
          </Tarjeta>
        </div>
      </div>
    </>
  );
};
