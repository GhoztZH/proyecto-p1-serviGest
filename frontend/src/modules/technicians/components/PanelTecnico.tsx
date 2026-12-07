import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { RequisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { PlazoBadge } from '../../requests/components/EstadoSolicitud.js';
import { solicitudService } from '../../requests/services/solicitud.service.js';
import type { Solicitud } from '../../requests/types/solicitud.types.js';
import type { Especialidad } from '../../catalogs/types/catalogo.types.js';
import { tecnicoService } from '../services/tecnico.service.js';
import type { Tecnico, TecnicoCambios } from '../types/tecnico.types.js';

export type ModoPanelTecnico = { modo: 'vacio' } | { modo: 'crear' } | { modo: 'editar'; tecnico: Tecnico } | { modo: 'ver'; tecnico: Tecnico };

interface PanelTecnicoProps {
  estado: ModoPanelTecnico;
  especialidades: Especialidad[];
  alCerrar: () => void;
  alGuardar: (mensaje: string) => void;
  /** Abre el formulario de edición desde el detalle (solo ADMIN). */
  alEditar?: (tecnico: Tecnico) => void;
}

const ESTADOS_ACTIVOS = 'ASIGNADA,EN_PROCESO,PENDIENTE_INFO';

/** Panel lateral de técnicos: detalle (A5/CO5) y formulario de alta o edición (solo ADMIN). */
/** Motivo que devuelve la API en un 409 (CARGA_ACTIVA o HISTORIAL). */
export function motivoConflicto(err: unknown): string | undefined {
  const e = err as { response?: { status?: number; data?: { error?: { details?: { motivo?: string } } } } } | null;
  return e?.response?.status === 409 ? e.response.data?.error?.details?.motivo : undefined;
}

export const PanelTecnico: React.FC<PanelTecnicoProps> = ({ estado, especialidades, alCerrar, alGuardar, alEditar }) => {
  if (estado.modo === 'vacio') {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <UserPlus aria-hidden="true" />
            <span className="titulo-tarjeta">Ningún técnico elegido</span>
            <span>Elige una fila para ver sus especialidades y solicitudes activas.</span>
          </div>
        </Tarjeta>
      </aside>
    );
  }
  return (
    <aside className="panel-lateral">
      {estado.modo === 'ver' && <DetalleTecnico tecnico={estado.tecnico} alEditar={alEditar} />}
      {estado.modo !== 'ver' && (
        <FormularioTecnico
          tecnico={estado.modo === 'editar' ? estado.tecnico : null}
          especialidades={especialidades}
          alCerrar={alCerrar}
          alGuardar={alGuardar}
        />
      )}
    </aside>
  );
};

function DetalleTecnico({ tecnico, alEditar }: { tecnico: Tecnico; alEditar?: (t: Tecnico) => void }) {
  const [activas, setActivas] = useState<Solicitud[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    solicitudService
      .listar({ tecnico_id: tecnico.id, estado: ESTADOS_ACTIVOS, orden: 'vencimiento', limit: 10, page: 1 })
      .then((r) => vigente && setActivas(r.data))
      .catch((err) => vigente && setError(mensajeDeError(err, 'No se pudieron cargar sus solicitudes')));
    return () => {
      vigente = false;
    };
  }, [tecnico.id]);

  return (
    <Tarjeta
      titulo={tecnico.nombre}
      as="div"
      extra={
        alEditar ? (
          <button type="button" className="enlace" onClick={() => alEditar(tecnico)}>
            Editar
          </button>
        ) : (
          <Link className="enlace" to="/workload">
            Ver en Carga del equipo
          </Link>
        )
      }
    >
      <div className="pila pila--sm">
        <span className="nota">Especialidades</span>
        <div className="tecnico__chips">
          {tecnico.especialidades.length ? tecnico.especialidades.map((e) => <Badge key={e.id}>{e.nombre}</Badge>) : <span className="nota">Sin especialidades</span>}
        </div>
      </div>
      <hr className="tarjeta__divisor" />
      <div className="pila pila--sm">
        <div className="fila fila--entre">
          <span className="titulo-tarjeta">Solicitudes activas</span>
          <span className="nota">
            {tecnico.carga_actual} de {tecnico.max_solicitudes_activas}
          </span>
        </div>
        {error && <Aviso tono="error">{error}</Aviso>}
        {activas === null && !error && <span className="nota">Cargando…</span>}
        {activas?.length === 0 && <span className="nota">No tiene solicitudes activas.</span>}
        {activas?.map((s) => (
          <div key={s.id} className="fila fila--entre">
            <div className="tecnico__ajuste-textos">
              <Link className="tabla__enlace" to={`/requests/${s.id}`}>
                {s.codigo}
              </Link>
              <span className="nota">{s.titulo}</span>
            </div>
            <PlazoBadge solicitud={s} />
          </div>
        ))}
      </div>
    </Tarjeta>
  );
}

function FormularioTecnico({
  tecnico,
  especialidades,
  alCerrar,
  alGuardar,
}: {
  tecnico: Tecnico | null;
  especialidades: Especialidad[];
  alCerrar: () => void;
  alGuardar: (mensaje: string) => void;
}) {
  const [nombre, setNombre] = useState(tecnico?.nombre ?? '');
  const [email, setEmail] = useState(tecnico?.email ?? '');
  const [password, setPassword] = useState('');
  const [cedula, setCedula] = useState(tecnico?.cedula ?? '');
  const [telefono, setTelefono] = useState(tecnico?.telefono ?? '');
  const [maximo, setMaximo] = useState(String(tecnico?.max_solicitudes_activas ?? 5));
  const [elegidas, setElegidas] = useState<number[]>(tecnico?.especialidades.map((e) => e.id) ?? []);
  const [activo, setActivo] = useState(tecnico?.activo ?? true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  /** El técnico tiene historial: no se puede eliminar, pero sí desactivar. */
  const [soloDesactivar, setSoloDesactivar] = useState(false);

  const opciones = especialidades.filter((e) => e.activo || elegidas.includes(e.id));
  const alternar = (id: number) => setElegidas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCampos({});
    if (elegidas.length === 0) {
      setCampos({ especialidades: 'Elige al menos una especialidad' });
      return;
    }
    setGuardando(true);
    const comunes = {
      nombre: nombre.trim(),
      email: email.trim(),
      cedula: cedula.trim(),
      telefono: telefono.trim(),
      max_solicitudes_activas: Number(maximo),
      especialidades: elegidas,
    };
    try {
      if (tecnico) {
        const cambios: TecnicoCambios = { ...comunes, activo };
        await tecnicoService.actualizar(tecnico.id, cambios);
        alGuardar(`Se guardaron los cambios de ${comunes.nombre}.`);
      } else {
        await tecnicoService.crear({ ...comunes, password });
        alGuardar(`Se registró al técnico ${comunes.nombre}.`);
      }
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo guardar el técnico'));
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!tecnico) return;
    setGuardando(true);
    setError(null);
    try {
      await tecnicoService.eliminar(tecnico.id);
      alGuardar(`Se eliminó al técnico ${tecnico.nombre}.`);
    } catch (err) {
      setConfirmarEliminar(false);
      setGuardando(false);
      if (motivoConflicto(err) === 'HISTORIAL') {
        setSoloDesactivar(true);
        return;
      }
      setError(mensajeDeError(err, 'No se pudo eliminar el técnico'));
    }
  };

  const desactivar = async () => {
    if (!tecnico) return;
    setGuardando(true);
    setError(null);
    try {
      await tecnicoService.actualizar(tecnico.id, { activo: false, disponible: false });
      alGuardar(`${tecnico.nombre} quedó desactivado: conserva su historial pero ya no recibe asignaciones.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo desactivar el técnico'));
      setGuardando(false);
    }
  };

  return (
    <Tarjeta titulo={tecnico ? 'Editar técnico' : 'Nuevo técnico'} as="div">
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar} noValidate>
        <Field label="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} error={campos.nombre} required autoFocus />
        <Field label="Correo de acceso" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={campos.email} required />
        {!tecnico && (
          <>
            <Field
              label="Contraseña inicial"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={campos.password}
              required
            />
            <RequisitosPassword password={password} />
          </>
        )}
        <Field
          label="Cédula"
          inputMode="numeric"
          maxLength={10}
          value={cedula}
          onChange={(e) => setCedula(e.target.value.replace(/\D/g, ''))}
          error={campos.cedula}
          required
        />
        <Field label="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} error={campos.telefono} />
        <Field
          label="Solicitudes activas como máximo"
          type="number"
          min={1}
          max={50}
          value={maximo}
          onChange={(e) => setMaximo(e.target.value)}
          error={campos.max_solicitudes_activas}
          helperText="Al llegar a este número no recibe nuevas asignaciones."
          required
        />
        <fieldset className="tecnico__especialidades">
          <legend className="campo__etiqueta">
            Especialidades<span className="campo__requerido" aria-hidden="true">*</span>
          </legend>
          {opciones.length === 0 && <span className="nota">Primero registra especialidades en Catálogos.</span>}
          {opciones.map((esp) => (
            <label key={esp.id} className="tecnico__opcion">
              <input type="checkbox" checked={elegidas.includes(esp.id)} onChange={() => alternar(esp.id)} />
              {esp.nombre}
            </label>
          ))}
          {campos.especialidades && <span className="campo__mensaje campo__mensaje--error">{campos.especialidades}</span>}
        </fieldset>
        {tecnico && (
          <div className="fila fila--entre">
            <label className="etiqueta" htmlFor={`tecnico-activo-${tecnico.id}`}>
              Técnico activo
            </label>
            <Interruptor id={`tecnico-activo-${tecnico.id}`} activo={activo} alCambiar={setActivo} etiqueta="Técnico activo" />
          </div>
        )}
        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : tecnico ? 'Guardar cambios' : 'Registrar técnico'}
          </Button>
        </div>
        {tecnico && soloDesactivar && (
          <Aviso tono="info" titulo={`${tecnico.nombre} tiene historial`}>
            <div className="pila pila--sm">
              <span>Atendió solicitudes, así que no se elimina: su historial se conserva para auditoría. Puedes desactivarlo para que deje de recibir asignaciones.</span>
              <div className="fila">
                <Button variant="ghost" size="sm" onClick={() => setSoloDesactivar(false)} disabled={guardando}>
                  Dejarlo como está
                </Button>
                <Button size="sm" onClick={desactivar} disabled={guardando}>
                  Desactivar técnico
                </Button>
              </div>
            </div>
          </Aviso>
        )}
        {tecnico && !soloDesactivar &&
          (confirmarEliminar ? (
            <Aviso tono="alerta" titulo={`¿Eliminar a ${tecnico.nombre}?`}>
              <div className="pila pila--sm">
                <span>Solo se elimina si nunca tuvo solicitudes. Si tiene historial, te ofreceremos desactivarlo.</span>
                <div className="fila">
                  <Button variant="ghost" size="sm" onClick={() => setConfirmarEliminar(false)} disabled={guardando}>
                    No, volver
                  </Button>
                  <Button variant="danger" size="sm" onClick={eliminar} disabled={guardando}>
                    Sí, eliminar
                  </Button>
                </div>
              </div>
            </Aviso>
          ) : (
            <button type="button" className="enlace" onClick={() => setConfirmarEliminar(true)}>
              Eliminar técnico
            </button>
          ))}
      </form>
    </Tarjeta>
  );
}
