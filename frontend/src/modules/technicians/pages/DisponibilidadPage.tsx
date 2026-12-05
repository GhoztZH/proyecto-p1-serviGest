import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { tecnicoService } from '../services/tecnico.service.js';
import type { Tecnico } from '../types/tecnico.types.js';
import '../technicians.css';

/**
 * Disponibilidad del técnico (ruta /availability).
 * Sin pantalla propia en Figma: reúne el interruptor de T1/T4 y la ficha de T5.
 */
export const DisponibilidadPage: React.FC = () => {
  const { user } = useAuth();
  const tecnicoId = user?.tecnicoId ?? null;

  const [tecnico, setTecnico] = useState<Tecnico | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'correcto' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    if (tecnicoId === null) return;
    let cancelado = false;
    tecnicoService
      .obtener(tecnicoId)
      .then((t) => { if (!cancelado) setTecnico(t); })
      .catch((err) => { if (!cancelado) setErrorCarga(mensajeDeError(err, 'No se pudo cargar tu ficha')); })
      .finally(() => { if (!cancelado) setCargando(false); });
    return () => { cancelado = true; };
  }, [tecnicoId]);

  const cambiarDisponibilidad = async (disponible: boolean) => {
    setAviso(null);
    setGuardando(true);
    try {
      setTecnico(await tecnicoService.cambiarMiDisponibilidad(disponible));
      setAviso({
        tono: 'correcto',
        texto: disponible ? 'Ya puedes recibir nuevas asignaciones.' : 'Pausaste tus asignaciones. Tus solicitudes actuales siguen contigo.',
      });
    } catch (err) {
      setAviso({ tono: 'error', texto: mensajeDeError(err, 'No se pudo cambiar tu disponibilidad') });
    } finally {
      setGuardando(false);
    }
  };

  const encabezado = <EncabezadoPagina titulo="Disponibilidad" subtitulo="Indica si puedes recibir nuevas asignaciones" />;

  if (tecnicoId === null) {
    return (
      <>
        {encabezado}
        <Aviso tono="error">Tu cuenta no tiene una ficha de técnico. Pide al administrador que la registre.</Aviso>
      </>
    );
  }
  if (cargando) {
    return (
      <>
        {encabezado}
        <p className="nota">Cargando tu ficha…</p>
      </>
    );
  }
  if (errorCarga || !tecnico) {
    return (
      <>
        {encabezado}
        <Aviso tono="error">{errorCarga ?? 'No se pudo cargar tu ficha'}</Aviso>
      </>
    );
  }

  const enLimite = tecnico.carga_actual >= tecnico.max_solicitudes_activas;
  const cupos = Math.max(tecnico.max_solicitudes_activas - tecnico.carga_actual, 0);
  const tonoCarga = !tecnico.disponible ? 'pausa' : enLimite ? 'alerta' : 'rol';

  return (
    <>
      {encabezado}

      <div className="columnas">
        <div className="pila">
          <Tarjeta titulo="Mi disponibilidad">
            {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
            <div className="tecnico__ajuste">
              <div className="tecnico__ajuste-textos">
                <span className="etiqueta">Disponible para asignaciones</span>
                <span className="nota">Si lo desactivas, no recibirás nuevas. Las que ya tienes siguen asignadas a ti.</span>
              </div>
              <Interruptor
                activo={tecnico.disponible}
                alCambiar={cambiarDisponibilidad}
                etiqueta="Disponible para asignaciones"
                disabled={guardando}
              />
            </div>
          </Tarjeta>

          <Tarjeta titulo="Mi carga de trabajo" extra={<Badge tone={!tecnico.disponible ? 'neutral' : enLimite ? 'warning' : 'success'}>{!tecnico.disponible ? 'En pausa' : enLimite ? 'Al límite' : 'Disponible'}</Badge>}>
            <div className="fila-dato">
              <span className="fila-dato__etiqueta">
                {tecnico.carga_actual} de {tecnico.max_solicitudes_activas} activas
              </span>
              <span className="fila-dato__valor">{cupos === 1 ? 'Queda 1 cupo' : `Quedan ${cupos} cupos`}</span>
            </div>
            <Progreso
              valor={tecnico.carga_actual / tecnico.max_solicitudes_activas}
              tono={tonoCarga}
              etiqueta={`Carga: ${tecnico.carga_actual} de ${tecnico.max_solicitudes_activas} solicitudes activas`}
            />
            {enLimite && tecnico.disponible && (
              <Aviso tono="alerta">Estás en tu límite: no recibirás nuevas asignaciones hasta resolver una solicitud.</Aviso>
            )}
          </Tarjeta>
        </div>

        <div className="pila">
          <Tarjeta titulo="Perfil técnico" extra={<span className="nota">Lo define el administrador</span>}>
            <div className="pila pila--sm">
              <span className="nota">Especialidades</span>
              {tecnico.especialidades.length > 0 ? (
                <div className="tecnico__chips">
                  {tecnico.especialidades.map((e) => (
                    <Badge key={e.id}>{e.nombre}</Badge>
                  ))}
                </div>
              ) : (
                <span className="nota">Sin especialidades registradas</span>
              )}
            </div>
            <hr className="tarjeta__divisor" />
            <div className="pila pila--sm">
              <div className="fila-dato">
                <span className="fila-dato__etiqueta">Solicitudes simultáneas</span>
                <span className="fila-dato__valor">Hasta {tecnico.max_solicitudes_activas}</span>
              </div>
              <div className="fila-dato">
                <span className="fila-dato__etiqueta">Disponible para asignaciones</span>
                <Badge tone={tecnico.disponible ? 'success' : 'neutral'}>{tecnico.disponible ? 'Sí' : 'No'}</Badge>
              </div>
            </div>
          </Tarjeta>
        </div>
      </div>
    </>
  );
};
