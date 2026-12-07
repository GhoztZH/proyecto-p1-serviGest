import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Info, Plus } from 'lucide-react';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { RequisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { useMigas } from '../../../shared/context/MigasContext.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { clienteService } from '../services/cliente.service.js';
import type { SedeDatos } from '../types/cliente.types.js';
import { MENSAJE_IDENTIFICACION, NOMBRE_MATRIZ, esMatriz, identificacionConFormato } from '../utils.js';
import '../clients.css';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A8 · Nuevo cliente (Administrador): datos de la empresa, su matriz, sedes adicionales opcionales y cuenta de acceso opcional. */
export const NuevoClientePage: React.FC = () => {
  const navegar = useNavigate();
  useMigas([{ texto: 'Clientes y sedes', ruta: '/clients' }, { texto: 'Nuevo cliente' }]);
  const [razon, setRazon] = useState('');
  const [identificacion, setIdentificacion] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [activo, setActivo] = useState(true);
  const [sedes, setSedes] = useState<SedeDatos[]>([{ nombre: NOMBRE_MATRIZ, direccion: '' }]);
  const [conCuenta, setConCuenta] = useState(false);
  const [cuentaEmail, setCuentaEmail] = useState('');
  const [cuentaPassword, setCuentaPassword] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const cambiarSede = (i: number, campo: keyof SedeDatos, valor: string) =>
    setSedes((prev) => prev.map((s, j) => (j === i ? { ...s, [campo]: valor } : s)));

  // Las sedes adicionales son opcionales, pero si se abre una fila debe completarse (y no puede llamarse "Matriz").
  const adicionales = sedes.slice(1);
  const adicionalesValidas = adicionales.every(
    (a) => (!a.nombre.trim() && !a.direccion.trim()) || (a.nombre.trim().length >= 2 && !esMatriz(a) && a.direccion.trim().length >= 5),
  );

  const checklist = [
    { texto: 'Nombre completado', cumple: razon.trim().length >= 3 },
    { texto: 'Identificación con formato válido', cumple: identificacionConFormato(identificacion) },
    { texto: 'Correo de contacto', cumple: CORREO.test(email.trim()) },
    { texto: 'Matriz con dirección', cumple: sedes[0]!.direccion.trim().length >= 5 },
    { texto: 'Las demás sedes, si hay, con nombre y dirección', cumple: adicionalesValidas },
  ];
  const listo = checklist.every((c) => c.cumple);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identificacionConFormato(identificacion)) {
      setCampos({ identificacion: MENSAJE_IDENTIFICACION });
      return;
    }
    if (!listo) return;
    setGuardando(true);
    setError(null);
    setCampos({});
    try {
      const creado = await clienteService.crear({
        identificacion,
        razon_social: razon.trim(),
        email: email.trim(),
        telefono: telefono.trim() || undefined,
        sedes: sedes.filter((s, i) => i === 0 || s.nombre.trim() || s.direccion.trim()).map((s) => ({ nombre: s.nombre.trim(), direccion: s.direccion.trim() })),
        cuenta: conCuenta ? { email: cuentaEmail.trim(), password: cuentaPassword } : undefined,
      });
      if (!activo) await clienteService.actualizar(creado.id, { activo: false });
      navegar('/clients', { replace: true });
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo registrar el cliente'));
      setGuardando(false);
    }
  };

  return (
    <form className="pila" onSubmit={enviar} noValidate>
      <EncabezadoPagina titulo="Nuevo cliente" subtitulo="Registra la empresa, su matriz y, si las tiene, sus sedes" />
      {error && <Aviso tono="error">{error}</Aviso>}

      <div className="cliente__formulario">
        <div className="pila">
          <Tarjeta titulo="Datos del cliente">
            <div className="pila pila--md">
              <div className="rejilla-2">
                <Field label="Nombre o razón social" value={razon} onChange={(e) => setRazon(e.target.value)} error={campos.razon_social} required autoFocus />
                <Field
                  label="Identificación (RUC o cédula)"
                  inputMode="numeric"
                  maxLength={13}
                  value={identificacion}
                  onChange={(e) => setIdentificacion(e.target.value.replace(/\D/g, ''))}
                  error={campos.identificacion}
                  required
                />
                <Field
                  label="Correo de contacto"
                  type="email"
                  placeholder="nombre@empresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={campos.email}
                  required
                />
                <Field label="Teléfono" placeholder="04 000 0000" value={telefono} onChange={(e) => setTelefono(e.target.value)} error={campos.telefono} />
              </div>
              <div className="fila fila--entre">
                <label className="etiqueta" htmlFor="cliente-activo">
                  Cliente activo
                </label>
                <Interruptor id="cliente-activo" activo={activo} alCambiar={setActivo} etiqueta="Cliente activo" />
              </div>
            </div>
          </Tarjeta>

          {sedes.map((s, i) => (
            <Tarjeta
              key={i}
              titulo={i === 0 ? 'Matriz' : `Sede ${i}`}
              extra={
                i === 0 ? (
                  <span className="nota">Oficina principal</span>
                ) : (
                  <button type="button" className="enlace" onClick={() => setSedes((prev) => prev.filter((_, j) => j !== i))}>
                    Quitar
                  </button>
                )
              }
            >
              <div className="pila pila--md">
                {i === 0 ? (
                  <Field label="Nombre" value={NOMBRE_MATRIZ} disabled helperText="Toda empresa tiene una matriz; las demás sedes se agregan abajo." />
                ) : (
                  <Field
                    label="Nombre de la sede"
                    placeholder="Ej.: Sucursal Norte"
                    value={s.nombre}
                    onChange={(e) => cambiarSede(i, 'nombre', e.target.value)}
                    error={campos[`sedes.${i}.nombre`] ?? (esMatriz(s) ? 'Ese nombre está reservado para la matriz' : undefined)}
                    required
                  />
                )}
                <Field
                  label="Dirección"
                  placeholder="Calle, número y referencia"
                  value={s.direccion}
                  onChange={(e) => cambiarSede(i, 'direccion', e.target.value)}
                  error={campos[`sedes.${i}.direccion`]}
                  required
                />
                {i === sedes.length - 1 && (
                  <button type="button" className="enlace fila" onClick={() => setSedes((prev) => [...prev, { nombre: '', direccion: '' }])}>
                    <Plus aria-hidden="true" size={16} /> Agregar una sede
                  </button>
                )}
              </div>
            </Tarjeta>
          ))}

          <Tarjeta titulo="Cuenta de acceso" extra={<span className="nota">Opcional</span>}>
            <div className="pila pila--md">
              <div className="fila fila--entre">
                <label className="etiqueta" htmlFor="cliente-cuenta">
                  Crear cuenta para que el cliente registre solicitudes
                </label>
                <Interruptor id="cliente-cuenta" activo={conCuenta} alCambiar={setConCuenta} etiqueta="Crear cuenta de acceso" />
              </div>
              {conCuenta && (
                <>
                  <Field
                    label="Correo de acceso"
                    type="email"
                    value={cuentaEmail}
                    onChange={(e) => setCuentaEmail(e.target.value)}
                    error={campos['cuenta.email']}
                    helperText="Puede ser distinto del correo de contacto."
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
                </>
              )}
            </div>
          </Tarjeta>
        </div>

        <Tarjeta titulo="Antes de guardar" as="aside">
          <ul className="cliente__checklist">
            {checklist.map((c) => (
              <li key={c.texto} className={c.cumple ? 'cumple' : undefined}>
                {c.cumple ? <Check aria-hidden="true" /> : <Info aria-hidden="true" />}
                {c.texto}
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>

      <div className="cliente__pie">
        <Button variant="ghost" onClick={() => navegar('/clients')} disabled={guardando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando || !listo}>
          {guardando ? 'Guardando…' : 'Guardar cliente'}
        </Button>
      </div>
    </form>
  );
};
