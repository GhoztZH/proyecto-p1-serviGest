import React, { useState } from 'react';
import { Building2, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { RequisitosPassword, requisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { clientService } from '../services/client.service.js';
import type { ClienteActualizar, ClienteDetalle, SedeNueva } from '../types/client.types.js';
import { PanelSedes } from './PanelSedes.js';

export type ModoPanelCliente =
  | { modo: 'vacio' }
  | { modo: 'crear' }
  | { modo: 'detalle'; cliente: ClienteDetalle };

interface PanelClienteProps {
  estado: ModoPanelCliente;
  puedeEditar: boolean;
  cargandoDetalle?: boolean;
  alCerrar: () => void;
  alGuardar: (mensaje: string, clienteIdSeleccionado?: number | null) => void;
  alRefrescarDetalle: (clienteId: number, mensaje: string) => void;
}

/** Formulario lateral para crear (A8), editar (A7/A8) o consultar (CO6) clientes y sus sedes. */
export const PanelCliente: React.FC<PanelClienteProps> = ({
  estado,
  puedeEditar,
  cargandoDetalle,
  alCerrar,
  alGuardar,
  alRefrescarDetalle,
}) => {
  if (cargandoDetalle) {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <Building2 aria-hidden="true" />
            <span>Cargando datos del cliente…</span>
          </div>
        </Tarjeta>
      </aside>
    );
  }

  if (estado.modo === 'vacio') {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <Building2 aria-hidden="true" />
            <span className="titulo-tarjeta">Ningún cliente elegido</span>
            <span>
              {puedeEditar
                ? 'Pulsa “Editar” en una fila o registra una empresa nueva.'
                : 'Pulsa “Ver” en una fila para consultar sus datos y sedes.'}
            </span>
          </div>
        </Tarjeta>
      </aside>
    );
  }

  if (estado.modo === 'crear') {
    return (
      <aside className="panel-lateral">
        <FormularioCrearCliente alCerrar={alCerrar} alGuardar={alGuardar} />
      </aside>
    );
  }

  return (
    <aside className="panel-lateral pila">
      {puedeEditar ? (
        <FormularioEditarCliente cliente={estado.cliente} alCerrar={alCerrar} alGuardar={alGuardar} />
      ) : (
        <DetalleSoloLectura cliente={estado.cliente} alCerrar={alCerrar} />
      )}
      <PanelSedes
        clienteId={estado.cliente.id}
        sedes={estado.cliente.sedes}
        puedeEditar={puedeEditar}
        alActualizar={(mensaje) => alRefrescarDetalle(estado.cliente.id, mensaje)}
      />
    </aside>
  );
};

function FormularioCrearCliente({
  alCerrar,
  alGuardar,
}: {
  alCerrar: () => void;
  alGuardar: (mensaje: string, clienteIdSeleccionado?: number | null) => void;
}) {
  const [identificacion, setIdentificacion] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');

  const [sedes, setSedes] = useState<SedeNueva[]>([{ nombre: 'Matriz', direccion: '' }]);
  const [crearCuenta, setCrearCuenta] = useState(true);
  const [cuentaEmail, setCuentaEmail] = useState('');
  const [cuentaPassword, setCuentaPassword] = useState('');

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const sedesValidas = sedes.filter((s) => s.nombre.trim() || s.direccion.trim());
  const { cumple: passwordCumple } = requisitosPassword(cuentaPassword);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const errLocal: Record<string, string> = {};
    if (!/^\d{10}(\d{3})?$/.test(identificacion.trim())) {
      errLocal.identificacion = 'Ingresa 10 dígitos (cédula) o 13 dígitos (RUC)';
    }
    if (razonSocial.trim().length < 2) errLocal.razon_social = 'La razón social es obligatoria';
    if (!email.trim()) errLocal.email = 'El correo empresarial es obligatorio';
    if (crearCuenta && !cuentaEmail.trim()) errLocal['cuenta.email'] = 'El correo de acceso es obligatorio';
    if (crearCuenta && !passwordCumple) errLocal['cuenta.password'] = 'La contraseña no cumple los requisitos';

    setCampos(errLocal);
    if (Object.keys(errLocal).length > 0) return;

    setGuardando(true);
    try {
      const creado = await clientService.crear({
        identificacion: identificacion.trim(),
        razon_social: razonSocial.trim(),
        email: email.trim(),
        telefono: telefono.trim() || undefined,
        direccion: direccion.trim() || undefined,
        sedes: sedesValidas.map((s) => ({ nombre: s.nombre.trim(), direccion: s.direccion.trim() })),
        cuenta: crearCuenta ? { email: cuentaEmail.trim(), password: cuentaPassword } : undefined,
      });
      alGuardar(`Se registró la empresa ${creado.razon_social}.`, creado.id);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo registrar el cliente'));
      setCampos(erroresDeCampos(err));
      setGuardando(false);
    }
  };

  return (
    <Tarjeta titulo="Nuevo cliente" as="div">
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar} noValidate>
        <Field
          label="Cédula o RUC"
          value={identificacion}
          onChange={(e) => setIdentificacion(e.target.value)}
          error={campos.identificacion}
          placeholder="0999999999001"
          maxLength={13}
          required
          autoFocus
        />
        <Field
          label="Razón social"
          value={razonSocial}
          onChange={(e) => setRazonSocial(e.target.value)}
          error={campos.razon_social}
          placeholder="Empresa S.A."
          required
        />
        <Field
          label="Correo empresarial"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={campos.email}
          helperText="Correo comercial de la empresa; puede diferir del correo de acceso."
          required
        />
        <Field
          label="Teléfono"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          error={campos.telefono}
          placeholder="042000000"
        />
        <Field
          label="Dirección principal"
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
          error={campos.direccion}
          placeholder="Av. Principal 100"
        />

        <hr className="tarjeta__divisor" />

        <div className="pila pila--sm">
          <div className="fila fila--entre">
            <span className="etiqueta">Sedes iniciales</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSedes((prev) => [...prev, { nombre: '', direccion: '' }])}
            >
              <Plus aria-hidden="true" />
              Sede
            </Button>
          </div>
          {campos.sedes && <span className="campo__mensaje campo__mensaje--error">{campos.sedes}</span>}
          {sedes.map((sede, idx) => (
            <div key={idx} className="sede-form-inline">
              <div className="fila fila--entre">
                <span className="nota">Sede {idx + 1}</span>
                {sedes.length > 1 && (
                  <button
                    type="button"
                    className="enlace"
                    aria-label={`Quitar sede ${idx + 1}`}
                    onClick={() => setSedes((prev) => prev.filter((_, j) => j !== idx))}
                  >
                    <Trash2 aria-hidden="true" size={14} />
                  </button>
                )}
              </div>
              <Field
                label="Nombre"
                value={sede.nombre}
                onChange={(e) =>
                  setSedes((prev) => prev.map((item, j) => (j === idx ? { ...item, nombre: e.target.value } : item)))
                }
                placeholder="Matriz"
              />
              <Field
                label="Dirección"
                value={sede.direccion}
                onChange={(e) =>
                  setSedes((prev) => prev.map((item, j) => (j === idx ? { ...item, direccion: e.target.value } : item)))
                }
                placeholder="Av. Principal 100"
              />
            </div>
          ))}
        </div>

        <hr className="tarjeta__divisor" />

        <div className="fila fila--entre">
          <label className="etiqueta" htmlFor="crear-cuenta-cliente">
            Crear cuenta de acceso
          </label>
          <Interruptor
            id="crear-cuenta-cliente"
            activo={crearCuenta}
            alCambiar={setCrearCuenta}
            etiqueta="Crear cuenta de acceso"
          />
        </div>

        {crearCuenta && (
          <div className="pila pila--sm">
            <Field
              label="Correo de acceso (login)"
              type="email"
              value={cuentaEmail}
              onChange={(e) => setCuentaEmail(e.target.value)}
              error={campos['cuenta.email']}
              placeholder="cliente@empresa.ec"
              required
            />
            <Field
              label="Contraseña inicial"
              type="password"
              autoComplete="new-password"
              value={cuentaPassword}
              onChange={(e) => setCuentaPassword(e.target.value)}
              error={campos['cuenta.password']}
              required
            />
            <RequisitosPassword password={cuentaPassword} />
          </div>
        )}

        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Creando…' : 'Crear cliente'}
          </Button>
        </div>
      </form>
    </Tarjeta>
  );
}

function FormularioEditarCliente({
  cliente,
  alCerrar,
  alGuardar,
}: {
  cliente: ClienteDetalle;
  alCerrar: () => void;
  alGuardar: (mensaje: string, clienteIdSeleccionado?: number | null) => void;
}) {
  const [identificacion, setIdentificacion] = useState(cliente.identificacion);
  const [razonSocial, setRazonSocial] = useState(cliente.razon_social);
  const [email, setEmail] = useState(cliente.email);
  const [telefono, setTelefono] = useState(cliente.telefono ?? '');
  const [direccion, setDireccion] = useState(cliente.direccion ?? '');
  const [activo, setActivo] = useState(cliente.activo);

  const [guardando, setGuardando] = useState(false);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const cambios: ClienteActualizar = {};
  if (identificacion.trim() !== cliente.identificacion) cambios.identificacion = identificacion.trim();
  if (razonSocial.trim() !== cliente.razon_social) cambios.razon_social = razonSocial.trim();
  if (email.trim() !== cliente.email) cambios.email = email.trim();
  if ((telefono.trim() || null) !== cliente.telefono) cambios.telefono = telefono.trim() || null;
  if ((direccion.trim() || null) !== cliente.direccion) cambios.direccion = direccion.trim() || null;
  if (activo !== cliente.activo) cambios.activo = activo;

  const hayCambios = Object.keys(cambios).length > 0;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hayCambios) return;
    setError(null);
    setCampos({});
    setGuardando(true);
    try {
      await clientService.actualizar(cliente.id, cambios);
      alGuardar(`Se actualizaron los datos de ${razonSocial.trim()}.`, cliente.id);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron guardar los cambios'));
      setCampos(erroresDeCampos(err));
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    setError(null);
    setGuardando(true);
    try {
      await clientService.eliminar(cliente.id);
      alGuardar(`Se eliminó el cliente ${cliente.razon_social}.`, null);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar el cliente'));
      setConfirmandoEliminar(false);
      setGuardando(false);
    }
  };

  return (
    <Tarjeta
      titulo="Editar cliente"
      as="div"
      extra={
        <Badge tone={cliente.activo ? 'success' : 'warning'}>{cliente.activo ? 'Activo' : 'Inactivo'}</Badge>
      }
    >
      {error && <Aviso tono="error">{error}</Aviso>}

      <form className="pila pila--md" onSubmit={guardar} noValidate>
        <Field
          label="Cédula o RUC"
          value={identificacion}
          onChange={(e) => setIdentificacion(e.target.value)}
          error={campos.identificacion}
          maxLength={13}
          required
        />
        <Field
          label="Razón social"
          value={razonSocial}
          onChange={(e) => setRazonSocial(e.target.value)}
          error={campos.razon_social}
          required
        />
        <Field
          label="Correo empresarial"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={campos.email}
          required
        />
        <Field
          label="Teléfono"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          error={campos.telefono}
        />
        <Field
          label="Dirección"
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
          error={campos.direccion}
        />

        {cliente.cuenta_email && (
          <Field
            label="Cuenta de acceso vinculada"
            value={cliente.cuenta_email}
            disabled
            helperText="Correo de login independiente del correo empresarial."
          />
        )}

        <div className="fila fila--entre">
          <div className="pila pila--sm">
            <label className="etiqueta" htmlFor={`cliente-activo-${cliente.id}`}>
              Cliente activo
            </label>
            <span className="nota">Desactivarlo también desactiva su cuenta de acceso.</span>
          </div>
          <Interruptor
            id={`cliente-activo-${cliente.id}`}
            activo={activo}
            alCambiar={setActivo}
            etiqueta="Cliente activo"
          />
        </div>

        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cerrar
          </Button>
          <Button type="submit" disabled={guardando || !hayCambios}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>

        <hr className="tarjeta__divisor" />

        {!confirmandoEliminar ? (
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setError(null);
              setConfirmandoEliminar(true);
            }}
            disabled={guardando}
          >
            Eliminar cliente
          </Button>
        ) : (
          <Aviso
            tono="alerta"
            titulo="¿Eliminar este cliente?"
            accion={
              <div className="fila">
                <Button variant="ghost" size="sm" onClick={() => setConfirmandoEliminar(false)} disabled={guardando}>
                  No
                </Button>
                <Button variant="danger" size="sm" onClick={eliminar} disabled={guardando}>
                  Sí, eliminar
                </Button>
              </div>
            }
          >
            Solo es posible si no tiene solicitudes registradas.
          </Aviso>
        )}
      </form>
    </Tarjeta>
  );
}

function DetalleSoloLectura({ cliente, alCerrar }: { cliente: ClienteDetalle; alCerrar: () => void }) {
  return (
    <Tarjeta
      titulo={cliente.razon_social}
      as="div"
      extra={<Badge tone={cliente.activo ? 'success' : 'warning'}>{cliente.activo ? 'Activo' : 'Inactivo'}</Badge>}
    >
      <div className="pila pila--md">
        <dl className="datos">
          <div>
            <dt>Identificación</dt>
            <dd>{cliente.identificacion}</dd>
          </div>
          <div>
            <dt>Correo empresarial</dt>
            <dd>{cliente.email}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>{cliente.telefono ?? '—'}</dd>
          </div>
          <div>
            <dt>Dirección</dt>
            <dd>{cliente.direccion ?? '—'}</dd>
          </div>
          <div>
            <dt>Cuenta de acceso</dt>
            <dd>{cliente.cuenta_email ?? 'Sin cuenta vinculada'}</dd>
          </div>
        </dl>
        <div className="fila fila--fin">
          <Button variant="ghost" onClick={alCerrar}>
            Cerrar
          </Button>
        </div>
      </div>
    </Tarjeta>
  );
}
