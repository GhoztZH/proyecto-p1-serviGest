import { useState } from 'react';
import { RegionCargando, SkeletonDetalle, SkeletonLista } from '../../../shared/components/atoms/Skeleton.js';
import { useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../../shared/context/AuthContext';
import { useMigas } from '../../../shared/context/MigasContext';
import { Badge } from '../../../shared/components/atoms/Badge';
import { Button, ButtonLink } from '../../../shared/components/atoms/Button';
import { Prioridad } from '../../../shared/components/atoms/Prioridad';
import { Aviso } from '../../../shared/components/molecules/Aviso';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta';
import { useSolicitud, useCambioSolicitud } from '../hooks/useSolicitud';
import { solicitudService } from '../services/solicitud.service';
import { Adjuntos } from '../components/Adjuntos';
import { Historial } from '../components/Historial';
import { EstadoBadge, PlazoBadge } from '../components/EstadoSolicitud';
import { PasosEstado } from '../components/PasosEstado';
import {
  CajaComentario,
  PanelDecision,
  PanelTecnico,
  PanelTecnicos,
  RespuestaCliente,
  TarjetaPlazo,
  TarjetaTecnico,
  preguntaPendiente,
} from '../components/PanelesSolicitud';
import type { SolicitudDetalle } from '../types/solicitud.types';
import '../requests.css';

function formatoFechaHora(fecha: string): string {
  return new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(fecha));
}

/** Datos, descripción, resolución y adjuntos de la solicitud. */
function TarjetaDetalle({ s, titulo, conDatos, alCambiar }: { s: SolicitudDetalle; titulo: string; conDatos: boolean; alCambiar: () => void }) {
  const { role } = useAuth();
  return (
    <Tarjeta titulo={titulo}>
      {conDatos && (
        <dl className="datos">
          <div>
            <dt>Cliente</dt>
            <dd>{s.cliente_nombre}</dd>
          </div>
          <div>
            <dt>Sede</dt>
            <dd>{s.sede_nombre}</dd>
          </div>
          <div>
            <dt>Categoría</dt>
            <dd>{s.categoria_nombre}</dd>
          </div>
          <div>
            <dt>Equipo</dt>
            <dd>{s.equipo_afectado}</dd>
          </div>
        </dl>
      )}
      <p className="solicitud__descripcion">{s.descripcion}</p>
      {s.resolucion && (
        <div className="solicitud__resolucion">
          <span className="solicitud__resolucion-titulo">Solución aplicada</span>
          <p className="solicitud__descripcion">{s.resolucion}</p>
          {s.fecha_resolucion && <span className="nota">Resuelta el {formatoFechaHora(s.fecha_resolucion)}</span>}
        </div>
      )}
      <Adjuntos solicitudId={s.id} adjuntos={s.adjuntos} puedeAdjuntar={s.acciones.puedeAdjuntar && role === 'CLIENTE'} alCambiar={alCambiar} />
    </Tarjeta>
  );
}

/** Cancelación por parte del cliente, con confirmación en línea (sin diálogos del navegador). */
function CancelarCliente({ s, alCambiar }: { s: SolicitudDetalle; alCambiar: () => void }) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);
  const [confirmando, setConfirmando] = useState(false);

  if (!s.acciones.transiciones.includes('CANCELADA')) return null;

  if (!confirmando) {
    return (
      <Button variant="ghost" onClick={() => setConfirmando(true)}>
        Cancelar solicitud
      </Button>
    );
  }
  return (
    <Aviso
      tono="alerta"
      titulo="¿Cancelar esta solicitud?"
      accion={
        <div className="fila">
          <Button variant="ghost" size="sm" onClick={() => setConfirmando(false)} disabled={cargando}>
            No
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={cargando}
            onClick={() => ejecutar(() => solicitudService.cambiarEstado(s.id, { estado: 'CANCELADA', comentario: 'Cancelada por el cliente', version: s.version }))}
          >
            Sí, cancelar
          </Button>
        </div>
      }
    >
      {error ?? 'No se podrá reabrir después.'}
    </Aviso>
  );
}

/** El cliente dueño cierra su solicitud resuelta (RESUELTA → CERRADA). */
function CerrarCliente({ s, alCambiar }: { s: SolicitudDetalle; alCambiar: () => void }) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);

  if (!s.acciones.transiciones.includes('CERRADA')) return null;

  return (
    <div className="fila">
      {error && <Aviso tono="error">{error}</Aviso>}
      <Button
        disabled={cargando}
        onClick={() => ejecutar(() => solicitudService.cambiarEstado(s.id, { estado: 'CERRADA', version: s.version }))}
      >
        {cargando ? 'Cerrando…' : 'Cerrar solicitud'}
      </Button>
    </div>
  );
}

/**
 * Detalle de una solicitud:
 * CO3 (Coordinador: decidir y asignar) · T3 (Técnico: atender y resolver) ·
 * C3 (Cliente: seguimiento y respuesta) · A2 (Administrador: consulta).
 */
export function SolicitudDetallePage() {
  const { id } = useParams<{ id: string }>();
  const { role } = useAuth();
  const { detalle, historial, recargar } = useSolicitud(Number(id));
  const s = detalle.datos;

  const listado = role === 'TECNICO' || role === 'CLIENTE' ? 'Mis solicitudes' : 'Solicitudes';
  useMigas([{ texto: listado, ruta: '/requests' }, { texto: s?.codigo ?? 'Detalle' }]);

  if (detalle.cargando && !s) {
    return <SkeletonDetalle texto="Cargando solicitud…" />;
  }

  if (detalle.error || !s) {
    return (
      <div className="pila">
        <Aviso tono="error" titulo="No se pudo abrir la solicitud">
          {detalle.error ?? 'Solicitud no encontrada'}
        </Aviso>
        <div>
          <ButtonLink to="/requests" variant="ghost">
            <ArrowLeft aria-hidden="true" />
            Volver a {listado.toLowerCase()}
          </ButtonLink>
        </div>
      </div>
    );
  }

  // Al cambiar de estado o versión se reinician los paneles (candidatos, textos).
  const clavePanel = `${s.estado}-${s.version}`;
  const tarjetaHistorial = (
    <Tarjeta titulo={role === 'CLIENTE' ? 'Historial de la solicitud' : 'Historial'}>
      {s.acciones.puedeComentar && role !== 'ADMIN' && <CajaComentario key={clavePanel} solicitudId={s.id} alCambiar={recargar} />}
      {historial.cargando && !historial.datos ? (
        <RegionCargando texto="Cargando historial…">
          <SkeletonLista filas={3} />
        </RegionCargando>
      ) : (
        <Historial entradas={historial.datos ?? []} />
      )}
    </Tarjeta>
  );

  /* ---------- Cliente (C3) ---------- */
  if (role === 'CLIENTE') {
    return (
      <>
        <EncabezadoPagina
          titulo={`${s.codigo} · ${s.titulo}`}
          subtitulo={`Creada el ${formatoFechaHora(s.created_at)} · Sede ${s.sede_nombre}`}
          acciones={
            <>
              <Prioridad codigo={s.prioridad} />
              <CerrarCliente key={clavePanel} s={s} alCambiar={recargar} />
              <CancelarCliente key={clavePanel} s={s} alCambiar={recargar} />
            </>
          }
        />
        {s.estado === 'CANCELADA' ? (
          <Aviso tono="error" titulo="Solicitud cancelada">
            Esta solicitud ya no se atenderá. Puedes crear una nueva si el problema continúa.
          </Aviso>
        ) : (
          <Tarjeta as="div">
            <PasosEstado estado={s.estado} />
          </Tarjeta>
        )}
        {s.estado === 'PENDIENTE_INFO' && (
          <RespuestaCliente key={clavePanel} solicitudId={s.id} pregunta={preguntaPendiente(historial.datos ?? [])} alCambiar={recargar} />
        )}
        <div className="columnas">
          <div className="pila">
            <TarjetaDetalle s={s} titulo="Tu solicitud" conDatos={false} alCambiar={recargar} />
            {tarjetaHistorial}
          </div>
          <div className="pila">
            <TarjetaTecnico solicitud={s} />
            {s.estado !== 'CANCELADA' && <TarjetaPlazo solicitud={s} />}
          </div>
        </div>
      </>
    );
  }

  /* ---------- Técnico (T3) ---------- */
  if (role === 'TECNICO') {
    return (
      <>
        <EncabezadoPagina
          titulo={`${s.codigo} · ${s.titulo}`}
          subtitulo={`${s.cliente_nombre} · Sede ${s.sede_nombre} · ${s.categoria_nombre}`}
          acciones={
            <>
              <Prioridad codigo={s.prioridad} />
              <EstadoBadge estado={s.estado} rol={role} />
            </>
          }
        />
        <div className="columnas">
          <div className="pila">
            <TarjetaDetalle s={s} titulo="Descripción del problema" conDatos alCambiar={recargar} />
            {tarjetaHistorial}
          </div>
          <div className="pila">
            <TarjetaPlazo solicitud={s} />
            <PanelTecnico key={clavePanel} solicitud={s} alCambiar={recargar} />
          </div>
        </div>
      </>
    );
  }

  /* ---------- Coordinador (CO3) y Administrador (A2, consulta) ---------- */
  const esCoordinador = role === 'COORDINADOR';
  return (
    <>
      <EncabezadoPagina
        titulo={`${s.codigo} · ${s.titulo}`}
        subtitulo={`Registrada el ${formatoFechaHora(s.created_at)} · ${s.cliente_nombre} · Sede ${s.sede_nombre}`}
      />
      <div className="solicitud__chips">
        <Prioridad codigo={s.prioridad} />
        <EstadoBadge estado={s.estado} rol={role} />
        <Badge>{s.categoria_nombre}</Badge>
        <PlazoBadge solicitud={s} />
      </div>

      {role === 'ADMIN' && (
        <Aviso tono="info" titulo="Vista de consulta">
          Aprobar, asignar y cerrar solicitudes lo hace el Coordinador.
        </Aviso>
      )}

      <div className="columnas">
        <div className="pila">
          <TarjetaDetalle s={s} titulo="Detalle de la solicitud" conDatos alCambiar={recargar} />
          {tarjetaHistorial}
        </div>
        <div className="pila">
          {esCoordinador && <PanelDecision key={`decision-${clavePanel}`} solicitud={s} alCambiar={recargar} />}
          {esCoordinador && s.acciones.puedeAsignar && <PanelTecnicos key={`tecnicos-${clavePanel}`} solicitud={s} alCambiar={recargar} />}
          {(!esCoordinador || !s.acciones.puedeAsignar) && <TarjetaTecnico solicitud={s} />}
          <TarjetaPlazo solicitud={s} />
        </div>
      </div>
    </>
  );
}
