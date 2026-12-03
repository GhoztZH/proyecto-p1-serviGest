import type { HistorialItem } from '../types/solicitud.types';
import { NOMBRE_ESTADO } from './EstadoSolicitud';
import type { Estado } from '../types/solicitud.types';
import { NOMBRE_ROL } from '../../../shared/utils/roles';
import type { Rol } from '../../../shared/types/api';

/** Historial de la solicitud (DS · Células · Paso de historial): lo más reciente arriba. */

function fechaRelativa(fechaStr: string): string {
  const minutos = Math.floor((Date.now() - new Date(fechaStr).getTime()) / 60000);
  if (minutos < 1) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `hace ${dias} día${dias !== 1 ? 's' : ''}`;
}

function formatoFechaHora(fechaStr: string): string {
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(fechaStr));
}

function tituloDe(e: HistorialItem): string {
  const d = e.detalle ?? {};
  switch (e.accion) {
    case 'CREACION':
      return 'Registrada';
    case 'ASIGNACION':
      return `Asignada a ${String(d.tecnico_nombre ?? 'un técnico')}`;
    case 'REASIGNACION':
      return `Reasignada a ${String(d.tecnico_nombre ?? 'otro técnico')}`;
    case 'COMENTARIO':
      return 'Comentario';
    case 'REAPERTURA':
      return 'Reabierta';
    case 'ADJUNTO':
      return `Archivos adjuntos${Array.isArray(d.archivos) ? `: ${d.archivos.join(', ')}` : ''}`;
    case 'CAMBIO_PRIORIDAD':
      return 'Prioridad ajustada';
    default:
      if (e.estado_nuevo) return NOMBRE_ESTADO[e.estado_nuevo as Estado] ?? e.estado_nuevo;
      return e.accion;
  }
}

export function Historial({ entradas }: { entradas: HistorialItem[] }) {
  if (!entradas.length) {
    return <p className="nota">Sin eventos todavía.</p>;
  }

  return (
    <ol className="linea-tiempo">
      {[...entradas].reverse().map((e, i) => (
        <li key={e.id} className={i === 0 ? 'linea-tiempo__paso linea-tiempo__paso--actual' : 'linea-tiempo__paso'}>
          <span className="linea-tiempo__punto" aria-hidden="true" />
          <div>
            <div className="linea-tiempo__titulo">{tituloDe(e)}</div>
            <div className="nota">
              {NOMBRE_ROL[e.usuario_rol as Rol] ?? e.usuario_rol} {e.usuario_nombre} ·{' '}
              <time dateTime={e.fecha} title={formatoFechaHora(e.fecha)}>
                {fechaRelativa(e.fecha)}
              </time>
            </div>
            {e.comentario && <p className="linea-tiempo__comentario">{e.comentario}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
