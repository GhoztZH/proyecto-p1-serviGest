import { useEffect, useState } from 'react';
import { api } from '../../../shared/api/client';
import { Button } from '../../../shared/components/atoms/Button';
import { Avatar } from '../../../shared/components/atoms/Avatar';
import { Progreso } from '../../../shared/components/atoms/Progreso';
import { SelectField, TextAreaField, Field } from '../../../shared/components/atoms/Field';
import { Aviso } from '../../../shared/components/molecules/Aviso';
import { Persona } from '../../../shared/components/molecules/Persona';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta';
import { useCambioSolicitud } from '../hooks/useSolicitud';
import { solicitudService } from '../services/solicitud.service';
import { infoPlazo } from './EstadoSolicitud';
import { nombrePrioridad } from '../../../shared/components/atoms/Prioridad';
import type { Estado, HistorialItem, SolicitudDetalle, TecnicoSugerido } from '../types/solicitud.types';

const MIN_MOTIVO = 10;
const MIN_RESOLUCION = 20;

function formatoFechaHora(fecha: string): string {
  return new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(fecha));
}

interface PanelProps {
  solicitud: SolicitudDetalle;
  alCambiar: () => void;
}

/* ------------------------------------------------------------------ */
/* Plazo de atención (T3 · C3 · CO3)                                   */
/* ------------------------------------------------------------------ */

export function TarjetaPlazo({ solicitud: s }: { solicitud: SolicitudDetalle }) {
  const { texto, tono } = infoPlazo(s);
  const abierta = s.estado_plazo === 'A_TIEMPO' || s.estado_plazo === 'POR_VENCER' || s.estado_plazo === 'VENCIDA';
  const transcurrido = s.horas_plazo > 0 ? (s.horas_plazo - s.horas_restantes) / s.horas_plazo : 0;
  const tonoBarra = tono === 'danger' ? 'error' : tono === 'warning' ? 'alerta' : 'rol';

  return (
    <Tarjeta titulo="Plazo de atención">
      <span className={`plazo__cifra plazo__cifra--${tono}`}>{texto}</span>
      {abierta && <Progreso valor={transcurrido} tono={tonoBarra} etiqueta="Tiempo transcurrido del plazo" />}
      <p className="nota">
        Fecha límite: {formatoFechaHora(s.fecha_limite)} · Prioridad {nombrePrioridad(s.prioridad)} ({s.horas_plazo} h)
      </p>
      {s.estado === 'PENDIENTE_INFO' && <p className="nota">El plazo sigue corriendo mientras se espera la información.</p>}
    </Tarjeta>
  );
}

/* ------------------------------------------------------------------ */
/* Técnico asignado (C3 · CO3)                                         */
/* ------------------------------------------------------------------ */

export function TarjetaTecnico({ solicitud: s }: { solicitud: SolicitudDetalle }) {
  const activa = s.asignaciones.find((a) => a.activa);
  return (
    <Tarjeta titulo="Técnico asignado">
      {s.tecnico_nombre ? (
        <Persona nombre={s.tecnico_nombre} detalle={activa ? `Asignado el ${formatoFechaHora(activa.fecha_asignacion)}` : undefined} />
      ) : (
        <p className="nota">Aún no se asigna un técnico.</p>
      )}
    </Tarjeta>
  );
}

/* ------------------------------------------------------------------ */
/* Decisión del coordinador (CO3)                                      */
/* ------------------------------------------------------------------ */

interface PrioridadCatalogo {
  id: number;
  nombre: string;
  horas_plazo: number;
}

export function PanelDecision({ solicitud: s, alCambiar }: PanelProps) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);
  const [comentario, setComentario] = useState('');
  const [prioridadId, setPrioridadId] = useState(String(s.prioridad_id));
  const [prioridades, setPrioridades] = useState<PrioridadCatalogo[]>([]);
  const t = s.acciones.transiciones;
  const esAprobacion = t.includes('APROBADA');

  useEffect(() => {
    if (!esAprobacion) return;
    api
      .get<{ data: PrioridadCatalogo[] }>('/catalogos/prioridades')
      .then((r) => setPrioridades(r.data.data ?? []))
      .catch(() => setPrioridades([]));
  }, [esAprobacion]);

  const motivoValido = comentario.trim().length >= MIN_MOTIVO;
  const cambiar = (estado: Estado, extra: { prioridad_id?: number } = {}) =>
    ejecutar(() => solicitudService.cambiarEstado(s.id, { estado, comentario: comentario.trim() || undefined, version: s.version, ...extra }));

  const reabrir = () => ejecutar(() => solicitudService.reabrir(s.id, comentario.trim()));

  // El coordinador no resuelve: esa transición es del técnico.
  const visibles = t.filter((e) => e !== 'RESUELTA');
  if (!visibles.length && !s.acciones.puedeReabrir) return null;

  const etiquetaMotivo = esAprobacion
    ? 'Motivo del rechazo'
    : s.acciones.puedeReabrir
      ? 'Motivo de la reapertura'
      : 'Comentario o motivo';

  return (
    <Tarjeta titulo="Decisión">
      {error && <Aviso tono="error">{error}</Aviso>}

      {esAprobacion && prioridades.length > 0 && (
        <SelectField label="Prioridad" value={prioridadId} onChange={(e) => setPrioridadId(e.target.value)}>
          {prioridades.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} · plazo de {p.horas_plazo} horas
            </option>
          ))}
        </SelectField>
      )}

      <TextAreaField
        label={etiquetaMotivo}
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        rows={2}
        placeholder={esAprobacion ? 'Obligatorio solo si rechazas' : `Mínimo ${MIN_MOTIVO} caracteres para cancelar, reabrir o pedir información`}
      />

      <div className="pila pila--sm">
        {esAprobacion ? (
          <div className="acciones-par">
            <Button variant="danger" disabled={cargando || !motivoValido} onClick={() => cambiar('CANCELADA')} title={motivoValido ? undefined : 'Escribe el motivo del rechazo'}>
              Rechazar
            </Button>
            <Button
              disabled={cargando}
              onClick={() => cambiar('APROBADA', Number(prioridadId) !== s.prioridad_id ? { prioridad_id: Number(prioridadId) } : {})}
            >
              Aprobar
            </Button>
          </div>
        ) : (
          <>
            {t.includes('CERRADA') && (
              <Button bloque disabled={cargando} onClick={() => cambiar('CERRADA')}>
                Cerrar solicitud
              </Button>
            )}
            {t.includes('EN_PROCESO') && (
              <Button variant="ghost" bloque disabled={cargando} onClick={() => cambiar('EN_PROCESO')}>
                {s.estado === 'RESUELTA' ? 'Devolver al técnico' : s.estado === 'PENDIENTE_INFO' ? 'Reanudar atención' : 'Marcar en proceso'}
              </Button>
            )}
            {t.includes('PENDIENTE_INFO') && (
              <Button variant="ghost" bloque disabled={cargando || !motivoValido} onClick={() => cambiar('PENDIENTE_INFO')}>
                Pedir información al cliente
              </Button>
            )}
            {s.acciones.puedeReabrir && (
              <Button variant="secondary" bloque disabled={cargando || !motivoValido} onClick={reabrir}>
                Reabrir solicitud
              </Button>
            )}
            {t.includes('CANCELADA') && (
              <Button variant="danger" bloque disabled={cargando || !motivoValido} onClick={() => cambiar('CANCELADA')}>
                Cancelar solicitud
              </Button>
            )}
          </>
        )}
      </div>
      {esAprobacion && <p className="nota">Tras aprobarla podrás elegir el técnico entre los sugeridos.</p>}
    </Tarjeta>
  );
}

/* ------------------------------------------------------------------ */
/* Técnicos sugeridos y asignación (CO3)                               */
/* ------------------------------------------------------------------ */

export function PanelTecnicos({ solicitud: s, alCambiar }: PanelProps) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);
  const [candidatos, setCandidatos] = useState<TecnicoSugerido[] | null>(null);
  const [tecnicoId, setTecnicoId] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const esReasignacion = s.estado !== 'APROBADA';

  useEffect(() => {
    let vigente = true;
    solicitudService
      .tecnicosSugeridos(s.id)
      .then((lista) => {
        if (vigente) setCandidatos([...lista].sort((a, b) => Number(b.elegible) - Number(a.elegible) || a.carga_actual - b.carga_actual));
      })
      .catch(() => {
        if (vigente) setCandidatos([]);
      });
    return () => {
      vigente = false;
    };
  }, [s.id]);

  const asignar = () => {
    if (!tecnicoId) return;
    ejecutar(() => solicitudService.asignar(s.id, { tecnico_id: tecnicoId, ...(esReasignacion ? { motivo: motivo.trim() } : {}) }));
  };

  return (
    <Tarjeta titulo={esReasignacion ? 'Reasignar técnico' : 'Técnicos sugeridos'} extra={<span className="nota">Por especialidad y carga</span>}>
      {error && <Aviso tono="error">{error}</Aviso>}

      {candidatos === null ? (
        <p className="nota">Buscando técnicos disponibles…</p>
      ) : candidatos.length === 0 ? (
        <p className="nota">No hay técnicos con la especialidad de esta categoría.</p>
      ) : (
        <div className="pila pila--sm" role="radiogroup" aria-label="Técnicos sugeridos">
          {candidatos.map((c) => {
            const actual = c.id === s.tecnico_id;
            const deshabilitado = !c.elegible || actual;
            const elegido = tecnicoId === c.id;
            const alLimite = c.carga_actual >= c.max_solicitudes_activas;
            const detalle = actual
              ? 'Asignado actualmente'
              : !c.disponible
                ? 'No disponible'
                : `${c.carga_actual} de ${c.max_solicitudes_activas} activas${!c.elegible && c.motivos[0] ? ` · ${c.motivos[0]}` : ''}`;
            const clase = ['opcion', elegido && 'opcion--elegida', deshabilitado && 'opcion--deshabilitada'].filter(Boolean).join(' ');
            return (
              <label key={c.id} className={clase}>
                <input type="radio" name="tecnico" value={c.id} checked={elegido} disabled={deshabilitado} onChange={() => setTecnicoId(c.id)} />
                <Avatar size="m" />
                <span className="opcion__textos">
                  <span className="titulo-tarjeta">{c.nombre}</span>
                  <span className="nota">{detalle}</span>
                  <Progreso
                    valor={c.max_solicitudes_activas ? c.carga_actual / c.max_solicitudes_activas : 0}
                    tono={!c.disponible ? 'pausa' : alLimite ? 'alerta' : 'rol'}
                    etiqueta={`Carga de ${c.nombre}`}
                  />
                </span>
              </label>
            );
          })}
        </div>
      )}

      {esReasignacion && candidatos && candidatos.length > 0 && (
        <TextAreaField
          label="Motivo de la reasignación"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={2}
          placeholder={`Mínimo ${MIN_MOTIVO} caracteres`}
          required
        />
      )}

      {candidatos && candidatos.length > 0 && (
        <Button bloque disabled={cargando || !tecnicoId || (esReasignacion && motivo.trim().length < MIN_MOTIVO)} onClick={asignar}>
          {cargando ? 'Asignando…' : esReasignacion ? 'Reasignar técnico' : 'Asignar técnico'}
        </Button>
      )}
    </Tarjeta>
  );
}

/* ------------------------------------------------------------------ */
/* Acciones del técnico (T3)                                           */
/* ------------------------------------------------------------------ */

export function PanelTecnico({ solicitud: s, alCambiar }: PanelProps) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);
  const [resolucion, setResolucion] = useState('');
  const [pregunta, setPregunta] = useState('');
  const [preguntando, setPreguntando] = useState(false);
  const t = s.acciones.transiciones;

  if (!t.length) return null;

  const cambiar = (estado: Estado, extra: { resolucion?: string; comentario?: string } = {}) =>
    ejecutar(() => solicitudService.cambiarEstado(s.id, { estado, version: s.version, ...extra }));

  return (
    <Tarjeta titulo="Acciones">
      {error && <Aviso tono="error">{error}</Aviso>}

      {t.includes('EN_PROCESO') && !preguntando && (
        <>
          <p className="nota">
            {s.estado === 'PENDIENTE_INFO' ? 'Cuando el cliente responda, reanuda la atención.' : 'Indica que empezaste a trabajar en la solicitud.'}
          </p>
          <Button bloque disabled={cargando} onClick={() => cambiar('EN_PROCESO')}>
            {s.estado === 'PENDIENTE_INFO' ? 'Reanudar atención' : 'Iniciar atención'}
          </Button>
        </>
      )}

      {t.includes('RESUELTA') && !preguntando && (
        <>
          <TextAreaField
            label="Descripción de la solución"
            value={resolucion}
            onChange={(e) => setResolucion(e.target.value)}
            rows={4}
            placeholder="Explica qué se hizo para resolver el problema…"
            helperText={`Mínimo ${MIN_RESOLUCION} caracteres. El cliente verá este texto.`}
          />
          <Button bloque disabled={cargando || resolucion.trim().length < MIN_RESOLUCION} onClick={() => cambiar('RESUELTA', { resolucion: resolucion.trim() })}>
            Marcar como resuelta
          </Button>
        </>
      )}

      {t.includes('PENDIENTE_INFO') &&
        (preguntando ? (
          <>
            <TextAreaField
              label="¿Qué necesitas que te aclare el cliente?"
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              rows={3}
              placeholder="Ej.: ¿El equipo enciende? ¿Desde cuándo falla? ¿Puedes enviar una foto del error?"
              autoFocus
            />
            <div className="acciones-par">
              <Button variant="ghost" onClick={() => setPreguntando(false)} disabled={cargando}>
                Volver
              </Button>
              <Button disabled={cargando || pregunta.trim().length < 5} onClick={() => cambiar('PENDIENTE_INFO', { comentario: pregunta.trim() })}>
                Enviar al cliente
              </Button>
            </div>
          </>
        ) : (
          <Button variant="secondary" bloque onClick={() => setPreguntando(true)}>
            Pedir más detalles al cliente
          </Button>
        ))}
    </Tarjeta>
  );
}

/* ------------------------------------------------------------------ */
/* Comentario en el historial                                          */
/* ------------------------------------------------------------------ */

export function CajaComentario({ solicitudId, alCambiar }: { solicitudId: number; alCambiar: () => void }) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);
  const [texto, setTexto] = useState('');

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (texto.trim().length < 2) return;
    ejecutar(() => solicitudService.comentar(solicitudId, texto.trim())).then((ok) => {
      if (ok) setTexto('');
    });
  };

  return (
    <div className="pila pila--sm">
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="respuesta-cliente" onSubmit={enviar}>
        <Field label="Agregar un comentario" ocultarEtiqueta value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un comentario…" />
        <Button type="submit" variant="ghost" disabled={cargando || texto.trim().length < 2}>
          Comentar
        </Button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Respuesta del cliente a una solicitud de información (C3)           */
/* ------------------------------------------------------------------ */

/** Última pregunta registrada al pasar a "pendiente de información". */
export function preguntaPendiente(historial: HistorialItem[]): string | null {
  const ultima = [...historial].reverse().find((h) => h.estado_nuevo === 'PENDIENTE_INFO');
  return ultima?.comentario ?? null;
}

export function RespuestaCliente({ solicitudId, pregunta, alCambiar }: { solicitudId: number; pregunta: string | null; alCambiar: () => void }) {
  const { ejecutar, cargando, error } = useCambioSolicitud(alCambiar);
  const [texto, setTexto] = useState('');
  const [enviada, setEnviada] = useState(false);

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (texto.trim().length < 2) return;
    ejecutar(() => solicitudService.comentar(solicitudId, texto.trim())).then((ok) => {
      if (!ok) return;
      setTexto('');
      setEnviada(true);
    });
  };

  if (enviada) {
    return (
      <Aviso tono="correcto" titulo="Respuesta enviada">
        El técnico la verá en el historial y retomará la atención.
      </Aviso>
    );
  }

  return (
    <div className="aviso aviso--alerta aviso--columna" role="status">
      <span className="aviso__titulo">El técnico necesita más información</span>
      {pregunta && <span>“{pregunta}”</span>}
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="respuesta-cliente" onSubmit={enviar}>
        <Field label="Tu respuesta" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe aquí tu respuesta…" />
        <Button type="submit" disabled={cargando || texto.trim().length < 2}>
          {cargando ? 'Enviando…' : 'Enviar respuesta'}
        </Button>
      </form>
      <span className="nota">Si te pidieron una captura o un documento, súbelo en “Adjuntos”.</span>
    </div>
  );
}
