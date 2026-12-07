import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { userService } from '../services/user.service.js';
import type { Rol, Usuario } from '../../../shared/types/api.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field, SelectField } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { RequisitosPassword, requisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { NOMBRE_ROL } from '../../../shared/utils/roles.js';
import { erroresDeCampos, mensajeDeError, motivoConflicto } from '../../../shared/utils/errores.js';
import { formatDateTime } from '../../../shared/utils/formatters.js';
import { catalogoService } from '../../catalogs/services/catalogo.service.js';
import type { Especialidad } from '../../catalogs/types/catalogo.types.js';
import { tecnicoService } from '../../technicians/services/tecnico.service.js';
import '../../technicians/technicians.css';

export type ModoPanel = { modo: 'vacio' } | { modo: 'crear' } | { modo: 'editar'; usuario: Usuario };

interface PanelUsuarioProps {
  estado: ModoPanel;
  alCerrar: () => void;
  /** Se llama tras guardar, con el mensaje a mostrar. */
  alGuardar: (mensaje: string) => void;
}

/** Roles que se pueden elegir al crear un colaborador. */
type RolNuevo = 'ADMIN' | 'COORDINADOR' | 'TECNICO';
/** Roles entre los que se puede cambiar una cuenta interna. */
type RolInterno = 'ADMIN' | 'COORDINADOR';

/** Qué podrá hacer la persona según el rol elegido (A6: se explica antes de crear la cuenta). */
const ALCANCE_ROL: Record<RolNuevo, string> = {
  COORDINADOR: 'Recibe, aprueba, prioriza y asigna solicitudes. Consulta técnicos, clientes y sedes.',
  ADMIN: 'Administra colaboradores, clientes, catálogos y parámetros, y consulta la auditoría.',
  TECNICO: 'Atiende las solicitudes que se le asignan y gestiona su disponibilidad. Requiere su ficha técnica.',
};

/** Formulario lateral (DS · Organismos · Formulario lateral) para crear o editar colaboradores. */
export const PanelUsuario: React.FC<PanelUsuarioProps> = ({ estado, alCerrar, alGuardar }) => {
  if (estado.modo === 'vacio') {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <UserPlus aria-hidden="true" />
            <span className="titulo-tarjeta">Ningún colaborador elegido</span>
            <span>Pulsa “Editar” en una fila o crea un colaborador nuevo.</span>
          </div>
        </Tarjeta>
      </aside>
    );
  }
  return (
    <aside className="panel-lateral">
      {estado.modo === 'crear' ? (
        <FormularioCrear alCerrar={alCerrar} alGuardar={alGuardar} />
      ) : (
        <FormularioEditar usuario={estado.usuario} alCerrar={alCerrar} alGuardar={alGuardar} />
      )}
    </aside>
  );
};

function FormularioCrear({ alCerrar, alGuardar }: Omit<PanelUsuarioProps, 'estado'>) {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<RolNuevo>('COORDINADOR');
  // Datos de la ficha técnica (solo si el rol es Técnico)
  const [cedula, setCedula] = useState('');
  const [telefono, setTelefono] = useState('');
  const [maximo, setMaximo] = useState('5');
  const [elegidas, setElegidas] = useState<number[]>([]);
  const [especialidades, setEspecialidades] = useState<Especialidad[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const esTecnico = rol === 'TECNICO';

  useEffect(() => {
    if (!esTecnico || especialidades.length) return;
    catalogoService.especialidades(true).then(setEspecialidades).catch(() => setEspecialidades([]));
  }, [esTecnico, especialidades.length]);

  const alternar = (id: number) => setElegidas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCampos({});
    if (esTecnico && elegidas.length === 0) {
      setCampos({ especialidades: 'Elige al menos una especialidad' });
      return;
    }
    setGuardando(true);
    try {
      if (esTecnico) {
        await tecnicoService.crear({
          nombre: nombre.trim(),
          email: email.trim(),
          password,
          cedula: cedula.trim(),
          telefono: telefono.trim() || undefined,
          max_solicitudes_activas: Number(maximo),
          especialidades: elegidas,
        });
      } else {
        await userService.crear({ nombre: nombre.trim(), email: email.trim(), password, rol });
      }
      alGuardar(`Se creó la cuenta de ${nombre.trim()}.`);
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo crear el colaborador'));
      setGuardando(false);
    }
  };

  return (
    <Tarjeta titulo="Nuevo colaborador" as="div">
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar} noValidate>
        <Field label="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} error={campos.nombre} required autoFocus />
        <Field label="Correo de acceso" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={campos.email} required />
        <SelectField label="Rol" value={rol} onChange={(e) => setRol(e.target.value as RolNuevo)} helperText={ALCANCE_ROL[rol]}>
          <option value="COORDINADOR">Coordinador</option>
          <option value="ADMIN">Administrador</option>
          <option value="TECNICO">Técnico</option>
        </SelectField>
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

        {esTecnico && (
          <>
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
            />
            <fieldset className="tecnico__especialidades">
              <legend className="campo__etiqueta">
                Especialidades<span className="campo__requerido" aria-hidden="true">*</span>
              </legend>
              {especialidades.map((es) => (
                <label key={es.id} className="tecnico__opcion">
                  <input type="checkbox" checked={elegidas.includes(es.id)} onChange={() => alternar(es.id)} />
                  <span>{es.nombre}</span>
                </label>
              ))}
              {campos.especialidades && <span className="campo__mensaje campo__mensaje--error">{campos.especialidades}</span>}
            </fieldset>
          </>
        )}

        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Creando…' : 'Crear colaborador'}
          </Button>
        </div>
      </form>
    </Tarjeta>
  );
}

function FormularioEditar({ usuario, alCerrar, alGuardar }: Omit<PanelUsuarioProps, 'estado'> & { usuario: Usuario }) {
  const { user } = useAuth();
  const esMiCuenta = user?.id === usuario.id;
  const esTecnico = usuario.rol === 'TECNICO';
  const rolEditable = !esMiCuenta && !esTecnico && usuario.rol !== 'CLIENTE';

  const [nombre, setNombre] = useState(usuario.nombre);
  const [email, setEmail] = useState(usuario.email);
  const [rol, setRol] = useState<Rol>(usuario.rol);
  const [activo, setActivo] = useState(usuario.activo);
  const [temporal, setTemporal] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  /** La cuenta tiene actividad: no se puede eliminar, pero sí desactivar. */
  const [soloDesactivar, setSoloDesactivar] = useState(false);

  const cambios: Partial<{ nombre: string; email: string; activo: boolean; rol: RolInterno }> = {};
  if (nombre.trim() !== usuario.nombre) cambios.nombre = nombre.trim();
  if (email.trim() !== usuario.email) cambios.email = email.trim();
  if (activo !== usuario.activo) cambios.activo = activo;
  if (rolEditable && rol !== usuario.rol) cambios.rol = rol as RolInterno;
  const hayCambios = Object.keys(cambios).length > 0 || temporal.length > 0;
  const temporalValida = !temporal || requisitosPassword(temporal).cumple;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hayCambios || !temporalValida) return;
    setError(null);
    setGuardando(true);
    try {
      if (Object.keys(cambios).length) await userService.actualizar(usuario.id, cambios);
      if (temporal) await userService.restablecerPassword(usuario.id, temporal);
      alGuardar(`Se guardaron los cambios de ${nombre.trim()}.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron guardar los cambios'));
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await userService.eliminar(usuario.id);
      alGuardar(`Se eliminó la cuenta de ${usuario.nombre}.`);
    } catch (err) {
      setConfirmarEliminar(false);
      setGuardando(false);
      if (motivoConflicto(err) === 'HISTORIAL') {
        setSoloDesactivar(true);
        return;
      }
      setError(mensajeDeError(err, 'No se pudo eliminar al colaborador'));
    }
  };

  const desactivar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await userService.actualizar(usuario.id, { activo: false });
      alGuardar(`${usuario.nombre} quedó desactivado: conserva su historial pero ya no puede ingresar.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo desactivar al colaborador'));
      setGuardando(false);
    }
  };

  return (
    <Tarjeta
      titulo="Editar colaborador"
      as="div"
      extra={<span className="nota">{usuario.ultimo_acceso ? `Último acceso: ${formatDateTime(usuario.ultimo_acceso)}` : 'Nunca ha ingresado'}</span>}
    >
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar}>
        <Field label="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        <Field label="Correo de acceso" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {rolEditable ? (
          <SelectField label="Rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)} helperText={ALCANCE_ROL[rol as RolNuevo]}>
            <option value="COORDINADOR">Coordinador</option>
            <option value="ADMIN">Administrador</option>
          </SelectField>
        ) : (
          <Field
            label="Rol"
            value={NOMBRE_ROL[usuario.rol]}
            disabled
            helperText={
              esMiCuenta
                ? 'No puedes cambiar tu propio rol.'
                : esTecnico
                  ? 'El rol de un técnico no se cambia: su ficha técnica depende de él.'
                  : undefined
            }
          />
        )}
        <Field
          label="Contraseña temporal"
          type="password"
          autoComplete="new-password"
          value={temporal}
          onChange={(e) => setTemporal(e.target.value)}
          placeholder="Déjala vacía para no cambiarla"
          error={temporalValida ? null : 'Mínimo 8 caracteres, con letra y número'}
        />
        <div className="fila fila--entre">
          <label className="etiqueta" htmlFor={`activo-${usuario.id}`}>
            Cuenta activa
          </label>
          <Interruptor id={`activo-${usuario.id}`} activo={activo} alCambiar={setActivo} etiqueta="Cuenta activa" />
        </div>
        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando || !hayCambios || !temporalValida}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>

        {esMiCuenta ? (
          <span className="nota">Es tu cuenta: no puedes eliminarla ni desactivarla.</span>
        ) : esTecnico ? (
          <span className="nota">
            Para eliminar a un técnico usa sus <Link className="enlace" to={`/technicians?q=${encodeURIComponent(usuario.nombre)}`}>fichas técnicas</Link>.
          </span>
        ) : soloDesactivar ? (
          <Aviso tono="info" titulo={`${usuario.nombre} tiene actividad registrada`}>
            <div className="pila pila--sm">
              <span>Ya ingresó o realizó cambios en el sistema, así que su registro se conserva para auditoría. Puedes desactivarlo para que no pueda ingresar.</span>
              <div className="fila">
                <Button variant="ghost" size="sm" onClick={() => setSoloDesactivar(false)} disabled={guardando}>
                  Dejarlo como está
                </Button>
                <Button size="sm" onClick={desactivar} disabled={guardando}>
                  Desactivar colaborador
                </Button>
              </div>
            </div>
          </Aviso>
        ) : confirmarEliminar ? (
          <Aviso tono="alerta" titulo={`¿Eliminar a ${usuario.nombre}?`}>
            <div className="pila pila--sm">
              <span>Solo se elimina si nunca ingresó ni realizó cambios. Si ya tiene actividad, te ofreceremos desactivarlo.</span>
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
            Eliminar colaborador
          </button>
        )}
      </form>
    </Tarjeta>
  );
}
