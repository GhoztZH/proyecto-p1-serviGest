import React, { useEffect, useState } from 'react';
import { RegionCargando, SkeletonTexto } from '../../../shared/components/atoms/Skeleton.js';
import { Building2, MapPin } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { clienteService } from '../services/cliente.service.js';
import type { ClienteCambios, ClienteConSedes, Sede } from '../types/cliente.types.js';
import { esMatriz } from '../utils.js';
import { MENSAJE_IDENTIFICACION, identificacionConFormato } from '../utils.js';

export type ModoPanelCliente = { modo: 'vacio' } | { modo: 'ver'; id: number } | { modo: 'editar'; cliente: ClienteConSedes };

interface PanelClienteProps {
  estado: ModoPanelCliente;
  /** Solo el ADMIN edita clientes y sedes. */
  editable: boolean;
  alCerrar: () => void;
  alGuardar: (mensaje: string) => void;
  alEditar: (cliente: ClienteConSedes) => void;
}

/** Panel lateral de A7 (ADMIN) y CO6 (COORDINADOR, solo lectura). */
export const PanelCliente: React.FC<PanelClienteProps> = ({ estado, editable, alCerrar, alGuardar, alEditar }) => {
  if (estado.modo === 'vacio') {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <Building2 aria-hidden="true" />
            <span className="titulo-tarjeta">Ningún cliente elegido</span>
            <span>Elige una fila para ver sus datos y sedes.</span>
          </div>
        </Tarjeta>
      </aside>
    );
  }
  return (
    <aside className="panel-lateral">
      {estado.modo === 'ver' ? (
        <DetalleCliente id={estado.id} editable={editable} alEditar={alEditar} alGuardar={alGuardar} />
      ) : (
        <FormularioCliente cliente={estado.cliente} alCerrar={alCerrar} alGuardar={alGuardar} />
      )}
    </aside>
  );
};

function DetalleCliente({ id, editable, alEditar, alGuardar }: { id: number; editable: boolean; alEditar: (c: ClienteConSedes) => void; alGuardar: (m: string) => void }) {
  const [cliente, setCliente] = useState<ClienteConSedes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [sedeEnEdicion, setSedeEnEdicion] = useState<Sede | 'nueva' | null>(null);

  useEffect(() => {
    let vigente = true;
    clienteService
      .obtener(id)
      .then((c) => vigente && setCliente(c))
      .catch((err) => vigente && setError(mensajeDeError(err, 'No se pudo cargar el cliente')));
    return () => {
      vigente = false;
    };
  }, [id, version]);

  if (error) return <Aviso tono="error">{error}</Aviso>;
  if (!cliente) {
    return (
      <Tarjeta as="div">
        <RegionCargando texto="Cargando cliente…">
          <SkeletonTexto lineas={5} />
        </RegionCargando>
      </Tarjeta>
    );
  }

  const sedeGuardada = () => {
    setSedeEnEdicion(null);
    setVersion((v) => v + 1);
  };

  return (
    <Tarjeta
      titulo={cliente.razon_social}
      as="div"
      extra={
        editable && (
          <button type="button" className="enlace" onClick={() => alEditar(cliente)}>
            Editar cliente
          </button>
        )
      }
    >
      <div className="pila pila--sm">
        <div className="fila-dato">
          <span className="fila-dato__etiqueta">Identificación</span>
          <span className="fila-dato__valor">{cliente.identificacion}</span>
        </div>
        <div className="fila-dato">
          <span className="fila-dato__etiqueta">Correo</span>
          <span className="fila-dato__valor">{cliente.email}</span>
        </div>
        <div className="fila-dato">
          <span className="fila-dato__etiqueta">Teléfono</span>
          <span className="fila-dato__valor">{cliente.telefono ?? '—'}</span>
        </div>
        <div className="fila-dato">
          <span className="fila-dato__etiqueta">Cuenta de acceso</span>
          <span className="fila-dato__valor">{cliente.cuenta_email ?? 'Sin cuenta'}</span>
        </div>
        {!cliente.activo && <Badge tone="warning">Inactivo</Badge>}
      </div>
      <hr className="tarjeta__divisor" />
      <div className="pila pila--sm">
        <div className="fila fila--entre">
          <span className="titulo-tarjeta">Matriz y sedes ({cliente.sedes.length})</span>
          <span className="nota">{cliente.total_solicitudes} solicitudes en total</span>
        </div>
        {cliente.sedes.length === 0 && <span className="nota">Este cliente aún no tiene matriz ni sedes.</span>}
        {[...cliente.sedes].sort((a, b) => Number(esMatriz(b)) - Number(esMatriz(a))).map((s) =>
          sedeEnEdicion !== 'nueva' && sedeEnEdicion?.id === s.id ? (
            <FormularioSede key={s.id} clienteId={cliente.id} sede={s} alCerrar={() => setSedeEnEdicion(null)} alGuardar={sedeGuardada} alEliminar={alGuardar} />
          ) : (
            <div key={s.id} className="cliente__sede">
              <MapPin aria-hidden="true" />
              <div className="cliente__sede-textos">
                <span className="persona__nombre">
                  {s.nombre} {esMatriz(s) ? <Badge>Matriz</Badge> : <Badge tone="neutral">Sede</Badge>} {!s.activo && <Badge tone="warning">Inactiva</Badge>}
                </span>
                <span className="nota">{s.direccion}</span>
              </div>
              {editable && (
                <button type="button" className="enlace" onClick={() => setSedeEnEdicion(s)} aria-label={`Editar sede ${s.nombre}`}>
                  Editar
                </button>
              )}
            </div>
          ),
        )}
        {editable &&
          (sedeEnEdicion === 'nueva' ? (
            <FormularioSede clienteId={cliente.id} sede={null} alCerrar={() => setSedeEnEdicion(null)} alGuardar={sedeGuardada} />
          ) : (
            <Button variant="secondary" bloque onClick={() => setSedeEnEdicion('nueva')}>
              + Agregar sede
            </Button>
          ))}
      </div>
    </Tarjeta>
  );
}

function FormularioSede({
  clienteId,
  sede,
  alCerrar,
  alGuardar,
  alEliminar,
}: {
  clienteId: number;
  sede: Sede | null;
  alCerrar: () => void;
  alGuardar: () => void;
  alEliminar?: (mensaje: string) => void;
}) {
  const [nombre, setNombre] = useState(sede?.nombre ?? '');
  const [direccion, setDireccion] = useState(sede?.direccion ?? '');
  const [activo, setActivo] = useState(sede?.activo ?? true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const d = { nombre: nombre.trim(), direccion: direccion.trim() };
      if (sede) await clienteService.actualizarSede(clienteId, sede.id, { ...d, activo });
      else await clienteService.crearSede(clienteId, d);
      alGuardar();
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo guardar la sede'));
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!sede) return;
    setGuardando(true);
    setError(null);
    try {
      await clienteService.eliminarSede(clienteId, sede.id);
      alEliminar?.(`Se eliminó la sede ${sede.nombre}.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar la sede'));
      setGuardando(false);
    }
  };

  return (
    <form className="cliente__sede pila pila--sm" onSubmit={guardar} noValidate>
      <div className="cliente__sede-textos pila pila--sm">
        {error && <Aviso tono="error">{error}</Aviso>}
        <Field label="Nombre de la sede" value={nombre} onChange={(e) => setNombre(e.target.value)} error={campos.nombre} required autoFocus />
        <Field label="Dirección" value={direccion} onChange={(e) => setDireccion(e.target.value)} error={campos.direccion} required />
        {sede && (
          <div className="fila fila--entre">
            <span className="etiqueta">Sede activa</span>
            <Interruptor activo={activo} alCambiar={setActivo} etiqueta="Sede activa" />
          </div>
        )}
        <div className="fila fila--entre">
          {sede ? (
            <button type="button" className="enlace" onClick={eliminar} disabled={guardando}>
              Eliminar sede
            </button>
          ) : (
            <span />
          )}
          <div className="cliente__sede-acciones">
            <Button variant="ghost" size="sm" onClick={alCerrar} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar sede'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function FormularioCliente({ cliente, alCerrar, alGuardar }: { cliente: ClienteConSedes; alCerrar: () => void; alGuardar: (m: string) => void }) {
  const [razon, setRazon] = useState(cliente.razon_social);
  const [identificacion, setIdentificacion] = useState(cliente.identificacion);
  const [email, setEmail] = useState(cliente.email);
  const [telefono, setTelefono] = useState(cliente.telefono ?? '');
  const [activo, setActivo] = useState(cliente.activo);
  const [cuentaEmail, setCuentaEmail] = useState(cliente.cuenta_email ?? '');
  const [cuentaPassword, setCuentaPassword] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identificacionConFormato(identificacion)) {
      setCampos({ identificacion: MENSAJE_IDENTIFICACION });
      return;
    }
    const cambios: ClienteCambios = {};
    if (razon.trim() !== cliente.razon_social) cambios.razon_social = razon.trim();
    if (identificacion !== cliente.identificacion) cambios.identificacion = identificacion;
    if (email.trim() !== cliente.email) cambios.email = email.trim();
    if (telefono.trim() !== (cliente.telefono ?? '')) cambios.telefono = telefono.trim();
    if (activo !== cliente.activo) cambios.activo = activo;
    if (cuentaEmail.trim() && cuentaEmail.trim() !== (cliente.cuenta_email ?? '')) {
      cambios.cuenta = { email: cuentaEmail.trim(), ...(cliente.cuenta_email ? {} : { password: cuentaPassword }) };
    }
    if (Object.keys(cambios).length === 0) {
      alCerrar();
      return;
    }
    setGuardando(true);
    setError(null);
    setCampos({});
    try {
      await clienteService.actualizar(cliente.id, cambios);
      alGuardar(`Se guardaron los cambios de ${razon.trim()}.`);
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo guardar el cliente'));
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await clienteService.eliminar(cliente.id);
      alGuardar(`Se eliminó el cliente ${cliente.razon_social}.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar el cliente'));
      setConfirmarEliminar(false);
      setGuardando(false);
    }
  };

  return (
    <Tarjeta titulo="Editar cliente" as="div">
      {error && <Aviso tono="error">{error}</Aviso>}
      <form className="pila pila--md" onSubmit={enviar} noValidate>
        <Field label="Nombre o razón social" value={razon} onChange={(e) => setRazon(e.target.value)} error={campos.razon_social} required />
        <Field
          label="Identificación (RUC o cédula)"
          inputMode="numeric"
          maxLength={13}
          value={identificacion}
          onChange={(e) => setIdentificacion(e.target.value.replace(/\D/g, ''))}
          error={campos.identificacion}
          required
        />
        <Field label="Correo de contacto" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={campos.email} required />
        <Field label="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} error={campos.telefono} />
        <Field
          label="Correo de la cuenta de acceso"
          type="email"
          value={cuentaEmail}
          onChange={(e) => setCuentaEmail(e.target.value)}
          error={campos['cuenta.email']}
          helperText={cliente.cuenta_email ? 'Con este correo inicia sesión el cliente.' : 'Opcional: crea una cuenta para que el cliente registre solicitudes.'}
        />
        {!cliente.cuenta_email && cuentaEmail.trim() && (
          <Field
            label="Contraseña inicial"
            type="password"
            autoComplete="new-password"
            value={cuentaPassword}
            onChange={(e) => setCuentaPassword(e.target.value)}
            error={campos['cuenta.password']}
            required
          />
        )}
        <div className="fila fila--entre">
          <label className="etiqueta" htmlFor={`cliente-activo-${cliente.id}`}>
            Cliente activo
          </label>
          <Interruptor id={`cliente-activo-${cliente.id}`} activo={activo} alCambiar={setActivo} etiqueta="Cliente activo" />
        </div>
        {!activo && cliente.activo && cliente.cuenta_email && <p className="nota">Al desactivarlo también se desactiva su cuenta de acceso.</p>}
        <div className="panel-lateral__acciones">
          <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>
        {confirmarEliminar ? (
          <Aviso tono="alerta" titulo={`¿Eliminar ${cliente.razon_social}?`}>
            <div className="pila pila--sm">
              <span>Solo se puede eliminar si no tiene solicitudes. Si las tiene, desactívalo.</span>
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
            Eliminar cliente
          </button>
        )}
      </form>
    </Tarjeta>
  );
}
