import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { Prioridad } from '../../../shared/components/atoms/Prioridad.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { EstadoBadge, NOMBRE_ESTADO, PlazoBadge } from '../../requests/components/EstadoSolicitud.js';
import { solicitudService } from '../../requests/services/solicitud.service.js';
import type { Estado, Solicitud } from '../../requests/types/solicitud.types.js';
import { tecnicoService } from '../../technicians/services/tecnico.service.js';
import type { Tecnico } from '../../technicians/types/tecnico.types.js';
import '../dashboard.css';

/**
 * A1 · Reportes globales del administrador.
 *
 * Los indicadores se calculan en el navegador con los endpoints vigentes
 * (`/solicitudes` y `/tecnicos`), porque `/dashboard/indicadores` aún no existe en el backend.
 */

const ESTADOS: Estado[] = ['REGISTRADA', 'APROBADA', 'ASIGNADA', 'EN_PROCESO', 'PENDIENTE_INFO', 'RESUELTA', 'CERRADA', 'CANCELADA'];
const PRIORIDADES = ['CRITICA', 'ALTA', 'MEDIA', 'BAJA'] as const;
const ACTIVAS = 'ASIGNADA,EN_PROCESO,PENDIENTE_INFO';
const PERIODOS = [
  { dias: 7, texto: 'Últimos 7 días' },
  { dias: 30, texto: 'Últimos 30 días' },
  { dias: 90, texto: 'Últimos 90 días' },
];

interface Datos {
  total: number;
  porEstado: Record<string, number>;
  porPrioridad: Record<string, number>;
  vencidas: number;
  porVencer: number;
  cumplidas: number;
  incumplidas: number;
  muestraParcial: boolean;
  tecnicos: Tecnico[];
  recientes: Solicitud[];
}

const fechaIso = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

async function cargarDatos(dias: number): Promise<Datos> {
  const hasta = new Date();
  const desde = new Date();
  desde.setDate(desde.getDate() - dias);
  const periodo = { desde: fechaIso(desde), hasta: fechaIso(hasta) };

  const [porEstadoLista, porPrioridadLista, vencidas, porVencer, terminadas, tecnicos, recientes] = await Promise.all([
    Promise.all(ESTADOS.map((e) => solicitudService.contar({ ...periodo, estado: e }))),
    Promise.all(PRIORIDADES.map((p) => solicitudService.contar({ ...periodo, prioridad: p }))),
    solicitudService.contar({ estado: ACTIVAS, vencimiento: 'vencida' }),
    solicitudService.contar({ estado: ACTIVAS, vencimiento: 'por_vencer' }),
    solicitudService.listar({ ...periodo, estado: 'RESUELTA,CERRADA', limit: 100, page: 1 }),
    tecnicoService.listar({ activo: true, limit: 100, page: 1 }),
    solicitudService.listar({ orden: 'recientes', limit: 6, page: 1 }),
  ]);

  const porEstado = Object.fromEntries(ESTADOS.map((e, i) => [e, porEstadoLista[i] ?? 0]));
  const porPrioridad = Object.fromEntries(PRIORIDADES.map((p, i) => [p, porPrioridadLista[i] ?? 0]));
  return {
    total: Object.values(porEstado).reduce((a, b) => a + b, 0),
    porEstado,
    porPrioridad,
    vencidas,
    porVencer,
    cumplidas: terminadas.data.filter((s) => s.estado_plazo === 'CUMPLIDA').length,
    incumplidas: terminadas.data.filter((s) => s.estado_plazo === 'INCUMPLIDA').length,
    muestraParcial: terminadas.meta.total > terminadas.data.length,
    tecnicos: tecnicos.data,
    recientes: recientes.data,
  };
}

const Kpi: React.FC<{ etiqueta: string; cifra: React.ReactNode; detalle: React.ReactNode }> = ({ etiqueta, cifra, detalle }) => (
  <Tarjeta>
    <div className="reportes__kpi">
      <span className="nota">{etiqueta}</span>
      <span className="reportes__cifra">{cifra}</span>
      <span className="nota">{detalle}</span>
    </div>
  </Tarjeta>
);

export const ReportesPage: React.FC = () => {
  const navigate = useNavigate();
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    cargarDatos(dias)
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((err) => { if (!cancelado) setError(mensajeDeError(err, 'No se pudieron cargar los reportes')); })
      .finally(() => { if (!cancelado) setCargando(false); });
    return () => { cancelado = true; };
  }, [dias]);

  const selector = (
    <select className="control" aria-label="Período del reporte" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
      {PERIODOS.map((p) => (
        <option key={p.dias} value={p.dias}>{p.texto}</option>
      ))}
    </select>
  );
  const encabezado = <EncabezadoPagina titulo="Reportes" subtitulo="Cumplimiento, carga y estado global de las solicitudes" acciones={selector} />;

  if (error) {
    return (
      <>
        {encabezado}
        <Aviso tono="error">{error}</Aviso>
      </>
    );
  }
  if (!datos) {
    return (
      <>
        {encabezado}
        <p className="nota">Cargando reportes…</p>
      </>
    );
  }

  const { total, porEstado, porPrioridad, vencidas, porVencer, cumplidas, incumplidas, tecnicos, recientes } = datos;
  const terminadas = cumplidas + incumplidas;
  const cumplimiento = terminadas > 0 ? Math.round((cumplidas / terminadas) * 100) : null;
  const abiertas = total - (porEstado.RESUELTA ?? 0) - (porEstado.CERRADA ?? 0) - (porEstado.CANCELADA ?? 0);
  const maxEstado = Math.max(1, ...Object.values(porEstado));
  const maxPrioridad = Math.max(1, ...Object.values(porPrioridad));

  return (
    <>
      {encabezado}
      <div className="pila" aria-busy={cargando}>
        <div className="reportes__kpis">
          <Kpi etiqueta="Solicitudes del período" cifra={total} detalle={`${abiertas} abiertas`} />
          <Kpi
            etiqueta="Cumplimiento de plazos"
            cifra={cumplimiento === null ? '—' : `${cumplimiento}%`}
            detalle={terminadas > 0 ? `${cumplidas} a tiempo · ${incumplidas} fuera de plazo${datos.muestraParcial ? ' (últimas 100)' : ''}` : 'Sin solicitudes resueltas'}
          />
          <Kpi etiqueta="Vencidas ahora" cifra={vencidas} detalle="Activas fuera de plazo" />
          <Kpi etiqueta="Por vencer" cifra={porVencer} detalle="Activas cerca de su límite" />
        </div>

        <div className="rejilla-2">
          <Tarjeta titulo="Solicitudes por estado">
            <div className="reportes__barras">
              {ESTADOS.map((e) => (
                <div key={e} className="reportes__barra">
                  <div className="fila-dato">
                    <span className="fila-dato__etiqueta">{NOMBRE_ESTADO[e]}</span>
                    <span className="fila-dato__valor">{porEstado[e]}</span>
                  </div>
                  <Progreso valor={(porEstado[e] ?? 0) / maxEstado} etiqueta={`${NOMBRE_ESTADO[e]}: ${porEstado[e]}`} tono={e === 'CANCELADA' ? 'error' : e === 'PENDIENTE_INFO' ? 'alerta' : 'rol'} />
                </div>
              ))}
            </div>
          </Tarjeta>

          <Tarjeta titulo="Solicitudes por prioridad">
            <div className="reportes__barras">
              {PRIORIDADES.map((p) => (
                <div key={p} className="reportes__barra">
                  <div className="fila-dato">
                    <span className="fila-dato__etiqueta"><Prioridad codigo={p} /></span>
                    <span className="fila-dato__valor">{porPrioridad[p]}</span>
                  </div>
                  <Progreso valor={(porPrioridad[p] ?? 0) / maxPrioridad} etiqueta={`Prioridad ${p}: ${porPrioridad[p]}`} tono={p === 'CRITICA' ? 'error' : 'rol'} />
                </div>
              ))}
            </div>
          </Tarjeta>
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
              {tecnicos.length === 0 && <p className="nota">No hay técnicos registrados.</p>}
              {tecnicos.map((t) => (
                <div key={t.id} className="reportes__barra">
                  <div className="fila-dato">
                    <span className="fila-dato__etiqueta">{t.nombre}</span>
                    <span className="fila-dato__valor">{t.carga_actual}/{t.max_solicitudes_activas}</span>
                  </div>
                  <Progreso
                    valor={t.max_solicitudes_activas ? t.carga_actual / t.max_solicitudes_activas : 0}
                    tono={!t.disponible ? 'pausa' : t.carga_actual >= t.max_solicitudes_activas ? 'alerta' : 'rol'}
                    etiqueta={`${t.nombre}: ${t.carga_actual} de ${t.max_solicitudes_activas} activas`}
                  />
                </div>
              ))}
            </div>
          </Tarjeta>
        </div>
      </div>
    </>
  );
};
