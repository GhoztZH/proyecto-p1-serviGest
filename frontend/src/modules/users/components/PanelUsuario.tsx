import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { userService } from '../services/user.service.js';
import type { Usuario } from '../../../shared/types/api.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field, SelectField } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { RequisitosPassword, requisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { NOMBRE_ROL } from '../../../shared/utils/roles.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { formatDateTime } from '../../../shared/utils/formatters.js';

export type ModoPanel = { modo: 'vacio' } | { modo: 'crear' } | { modo: 'editar'; usuario: Usuario };

interface PanelUsuarioProps {
  estado: ModoPanel;
  alCerrar: () => void;
  /** Se llama tras guardar, con el mensaje a mostrar. */
  alGuardar: (mensaje: string) => void;
}

/** Qué podrá hacer la persona según el rol elegido (A6: se explica antes de crear la cuenta). */
const ALCANCE_ROL = {
  COORDINADOR: 'Recibe, aprueba, prioriza y asigna solicitudes. Consulta técnicos, clientes y sedes.',
  ADMIN: 'Administra usuarios, clientes, catálogos y parámetros, y consulta la auditoría.',
} as const;

/** Formulario lateral (DS · Organismos · Formulario lateral) para crear o editar cuentas internas. */
export const PanelUsuario: React.FC<PanelUsuarioProps> = ({ estado, alCerrar, alGuardar }) => {
  if (estado.modo === 'vacio') {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <UserPlus aria-hidden="true" />
            <span className="titulo-tarjeta">Ninguna cuenta elegida</span>
            <span>Pulsa “Editar” en una fila o crea un usuario nuevo.</span>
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
  const [rol, setRol] = useState<'ADMIN' | 'COORDINADOR'>('COORDINADOR');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await userService.crear({ nombre: nombre.trim(), email: email.trim(), password, rol });
      alGuardar(`Se creó la cuenta de ${nombre.trim()}.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo crear el usuario'));
      setGuardando(false);
    }
  };

  return (
    <Tarjeta titulo="Nuevo usuario" as="div">
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar}>
        <Field label="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} required autoFocus />
        <Field label="Correo de acceso" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <SelectField
          label="Rol"
          value={rol}
          onChange={(e) => setRol(e.target.value as 'ADMIN' | 'COORDINADOR')}
          helperText={ALCANCE_ROL[rol]}
        >
          <option value="COORDINADOR">Coordinador</option>
          <option value="ADMIN">Administrador</option>
        </SelectField>
        <Field
          label="Contraseña inicial"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <RequisitosPassword password={password} />
        <p className="nota">Técnicos y clientes se registran desde sus propios módulos.</p>
        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Creando…' : 'Crear usuario'}
          </Button>
        </div>
      </form>
    </Tarjeta>
  );
}

function FormularioEditar({ usuario, alCerrar, alGuardar }: Omit<PanelUsuarioProps, 'estado'> & { usuario: Usuario }) {
  const [nombre, setNombre] = useState(usuario.nombre);
  const [email, setEmail] = useState(usuario.email);
  const [activo, setActivo] = useState(usuario.activo);
  const [temporal, setTemporal] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambios: Partial<{ nombre: string; email: string; activo: boolean }> = {};
  if (nombre.trim() !== usuario.nombre) cambios.nombre = nombre.trim();
  if (email.trim() !== usuario.email) cambios.email = email.trim();
  if (activo !== usuario.activo) cambios.activo = activo;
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

  return (
    <Tarjeta
      titulo="Editar usuario"
      as="div"
      extra={<span className="nota">{usuario.ultimo_acceso ? `Último acceso: ${formatDateTime(usuario.ultimo_acceso)}` : 'Nunca ha ingresado'}</span>}
    >
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar}>
        <Field label="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        <Field label="Correo de acceso" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Rol" value={NOMBRE_ROL[usuario.rol]} disabled helperText="El rol no se cambia después de crear la cuenta." />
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
      </form>
    </Tarjeta>
  );
}
