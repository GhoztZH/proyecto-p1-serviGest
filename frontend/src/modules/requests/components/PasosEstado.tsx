import { Fragment } from 'react';
import { Check } from 'lucide-react';
import type { Estado } from '../types/solicitud.types';

/** Pasos de estado (DS · Células · Paso de estado): en qué etapa va la solicitud (C3). */
const PASOS: { estado: Estado; texto: string }[] = [
  { estado: 'REGISTRADA', texto: 'Registrada' },
  { estado: 'APROBADA', texto: 'Aprobada' },
  { estado: 'ASIGNADA', texto: 'Asignada' },
  { estado: 'EN_PROCESO', texto: 'En proceso' },
  { estado: 'RESUELTA', texto: 'Resuelta' },
  { estado: 'CERRADA', texto: 'Cerrada' },
];

export function PasosEstado({ estado }: { estado: Estado }) {
  // Pendiente de información es una pausa dentro de "En proceso".
  const referencia: Estado = estado === 'PENDIENTE_INFO' ? 'EN_PROCESO' : estado;
  const actual = PASOS.findIndex((p) => p.estado === referencia);

  return (
    <ol className="pasos" aria-label="Avance de la solicitud">
      {PASOS.map((p, i) => {
        const hecho = i < actual || (i === actual && estado === 'CERRADA');
        const esActual = i === actual && !hecho;
        const clase = ['pasos__paso', hecho && 'pasos__paso--hecho', esActual && 'pasos__paso--actual'].filter(Boolean).join(' ');
        const texto = esActual && estado === 'PENDIENTE_INFO' ? 'Esperando tu respuesta' : p.texto;
        return (
          <Fragment key={p.estado}>
            <li className={clase} aria-current={esActual ? 'step' : undefined}>
              <span className="pasos__punto">{hecho && <Check aria-hidden="true" />}</span>
              {texto}
              {i < PASOS.length - 1 && <span className="pasos__linea" aria-hidden="true" />}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
