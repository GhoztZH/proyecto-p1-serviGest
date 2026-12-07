import React, { useCallback, useEffect, useState } from 'react';
import { RegionCargando, SkeletonKpis, SkeletonTarjeta } from '../../../shared/components/atoms/Skeleton.js';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Marcador } from '../../../shared/components/atoms/Marcador.js';
import { Prioridad } from '../../../shared/components/atoms/Prioridad.js';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { PlazoBadge } from '../../requests/components/EstadoSolicitud.js';
import { solicitudService } from '../../requests/services/solicitud.service.js';
import type { Solicitud } from '../../requests/types/solicitud.types.js';
import { tecnicoService } from '../services/tecnico.service.js';
import type { Tecnico } from '../types/tecnico.types.js';
import '../technicians.css';

/** Estados que cuentan como trabajo activo del técnico (misma regla que la carga en el backend). */
const ACTIVAS = 'ASIGNADA,EN_PROCESO,PENDIENTE_INFO';

interface DatosPanel {
  tecnico: Tecnico;
  primero: Solicitud[];
  porVencer: number;
  vencidas: number;
}

/** T1 · Mi panel del técnico: su carga, lo más urgente y su disponibilidad. */
export const MiPanelPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const tecnicoId = user?.tecnicoId ?? null;

  const [datos, setDatos] = useState<DatosPanel | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorDisponibilidad, setErrorDisponibilidad] = useState<string | null>(null);

  const cargar = useCallback(async (id: number) => {
    const [tecnico, lista, porVencer, vencidas] = await Promise.all([
      tecnicoService.obtener(id),
      solicitudService.listar({ estado: ACTIVAS, orden: 'vencimiento', limit: 5, page: 1 }),
      solicitudService.contar({ estado: ACTIVAS, vencimiento: 'por_vencer' }),
      solicitudService.contar({ estado: ACTIVAS, vencimiento: 'vencida' }),
    ]);
    return { tecnico, primero: lista.data, porVencer, vencidas };
  }, []);

  useEffect(() => {
    if (tecnicoId === null) return;
    let cancelado = false;
    cargar(tecnicoId)
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((err) => { if (!cancelado) setError(mensajeDeError(err, 'No se pudo cargar tu panel')); })
      .finally(() => { if (!cancelado) setCargando(false); });
    return () => { cancelado = true; };
  }, [tecnicoId, cargar]);

  const cambiarDisponibilidad = async (disponible: boolean) => {
    setErrorDisponibilidad(null);
    setGuardando(true);
    try {
      const tecnico = await tecnicoService.cambiarMiDisponibilidad(disponible);
      setDatos((d) => (d ? { ...d, tecnico } : d));
    } catch (err) {
      setErrorDisponibilidad(mensajeDeError(err, 'No se pudo cambiar tu disponibilidad'));
    } finally {
      setGuardando(false);
    }
  };

  const primerNombre = user?.nombre.split(' ')[0] ?? '';

  if (tecnicoId === null) {
    return (
      <>
        <EncabezadoPagina titulo={`Hola, ${primerNombre}`} />
        <Aviso tono="error">Tu cuenta no tiene una ficha de técnico. Pide al administrador que la registre.</Aviso>
      </>
    );
  }
  if (cargando) {
    return (
      <>
        <EncabezadoPagina titulo={`Hola, ${primerNombre}`} />
        <RegionCargando texto="Cargando tu panel…" className="pila">
          <SkeletonKpis />
          <div className="columnas">
            <SkeletonTarjeta lineas={5} />
            <SkeletonTarjeta lineas={3} />
          </div>
        </RegionCargando>
      </>
    );
  }
  if (error || !datos) {
    return (
      <>
        <EncabezadoPagina titulo={`Hola, ${primerNombre}`} />
        <Aviso tono="error">{error ?? 'No se pudo cargar tu panel'}</Aviso>
      </>
    );
  }

  const { tecnico, primero, porVencer, vencidas } = datos;
  const enLimite = tecnico.carga_actual >= tecnico.max_solicitudes_activas;
  const cupos = Math.max(tecnico.max_solicitudes_activas - tecnico.carga_actual, 0);

  return (
    <>
      <EncabezadoPagina
        titulo={`Hola, ${primerNombre}`}
        subtitulo={`Tienes ${tecnico.carga_actual} ${tecnico.carga_actual === 1 ? 'solicitud activa' : 'solicitudes activas'} · tu límite es de ${tecnico.max_solicitudes_activas}`}
        acciones={
          <div className="fila">
            <span className="etiqueta">Disponible para asignaciones</span>
            <Interruptor activo={tecnico.disponible} alCambiar={cambiarDisponibilidad} etiqueta="Disponible para asignaciones" disabled={guardando} />
          </div>
        }
      />

      <div className="pila">
        {errorDisponibilidad && <Aviso tono="error">{errorDisponibilidad}</Aviso>}

        <div className="tecnico__kpis">
          <Tarjeta>
            <div className="tecnico__kpi">
              <span className="nota">Activas</span>
              <span className="tecnico__cifra">{tecnico.carga_actual}</span>
              <span className="nota">Límite: {tecnico.max_solicitudes_activas} simultáneas</span>
            </div>
          </Tarjeta>
          <Tarjeta>
            <div className="tecnico__kpi">
              <span className="nota">Por vencer</span>
              <span className="tecnico__cifra">{porVencer}</span>
              <span className="nota">{vencidas === 1 ? '1 ya vencida' : `${vencidas} ya vencidas`}</span>
            </div>
          </Tarjeta>
          <Tarjeta extra={<Marcador titulo="Resueltas del mes: indicadores del módulo dashboard (Integrante 4)" />}>
            <div className="tecnico__kpi">
              <span className="nota">Resueltas este mes</span>
              <span className="nota">Se mostrará cuando el módulo de indicadores lo entregue.</span>
            </div>
          </Tarjeta>
          <Tarjeta extra={<Marcador titulo="Cumplimiento de plazos: indicadores del módulo dashboard (Integrante 4)" />}>
            <div className="tecnico__kpi">
              <span className="nota">Cumplimiento de plazos</span>
              <span className="nota">Se mostrará cuando el módulo de indicadores lo entregue.</span>
            </div>
          </Tarjeta>
        </div>

        <div className="columnas">
          <Tarjeta titulo="Para atender primero" extra={<Link className="enlace" to="/requests">Ver todas</Link>}>
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Código</th>
                    <th scope="col">Solicitud</th>
                    <th scope="col">Prioridad</th>
                    <th scope="col">Plazo</th>
                  </tr>
                </thead>
                <tbody>
                  {primero.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="tabla__vacia">
                        No tienes solicitudes activas.
                      </td>
                    </tr>
                  ) : (
                    primero.map((s) => (
                      <tr key={s.id} className="tabla__fila--interactiva" onClick={() => navigate(`/requests/${s.id}`)}>
                        <td className="tabla__codigo">{s.codigo}</td>
                        <td className="tabla__principal">
                          <Link to={`/requests/${s.id}`} className="tabla__enlace" onClick={(e) => e.stopPropagation()}>
                            {s.titulo}
                          </Link>
                        </td>
                        <td>
                          <Prioridad codigo={s.prioridad} />
                        </td>
                        <td>
                          <PlazoBadge solicitud={s} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="nota">Ordenadas por fecha límite: lo más urgente aparece arriba.</p>
          </Tarjeta>

          <div className="pila">
            <Tarjeta titulo="Mi carga de trabajo">
              <div className="fila-dato">
                <span className="fila-dato__etiqueta">
                  {tecnico.carga_actual} de {tecnico.max_solicitudes_activas} activas
                </span>
                <span className="fila-dato__valor">{cupos === 1 ? 'Queda 1 cupo' : `Quedan ${cupos} cupos`}</span>
              </div>
              <Progreso
                valor={tecnico.carga_actual / tecnico.max_solicitudes_activas}
                tono={!tecnico.disponible ? 'pausa' : enLimite ? 'alerta' : 'rol'}
                etiqueta={`Carga: ${tecnico.carga_actual} de ${tecnico.max_solicitudes_activas} solicitudes activas`}
              />
            </Tarjeta>

            <Tarjeta titulo="Notificaciones recientes" extra={<Marcador titulo="Notificaciones: módulo notifications (Integrante 4)" />}>
              <p className="nota">Tus avisos aparecerán aquí cuando el módulo de notificaciones esté disponible.</p>
            </Tarjeta>
          </div>
        </div>
      </div>
    </>
  );
};
