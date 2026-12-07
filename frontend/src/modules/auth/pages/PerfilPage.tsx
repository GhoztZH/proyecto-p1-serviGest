import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../shared/context/AuthContext.js';
import type { Rol } from '../../../shared/types/api.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Avatar } from '../../../shared/components/atoms/Avatar.js';
import { Marcador } from '../../../shared/components/atoms/Marcador.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { NOMBRE_ROL } from '../../../shared/utils/roles.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { authService } from '../services/auth.service.js';
import { RequisitosPassword, requisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';
import { MiEmpresaCard } from '../../clients/components/MiEmpresaCard.js';
import { FichaTecnicaTarjeta } from '../../technicians/components/PerfilTecnicoTarjeta.js';
import { guardarAvisoSesion } from '../../../shared/utils/avisoSesion.js';
import { rutaLoginPara } from '../../../shared/utils/rutasAcceso.js';
import '../auth.css';

/** Qué puede hacer cada rol (A3 · CO8 · T5 · C5, tarjeta "Rol y permisos"). */
const PERMISOS: Record<Rol, { titulo: string; chips: string[]; filas: [string, string][] }> = {
  ADMIN: {
    titulo: 'Gestiona',
    chips: ['Usuarios', 'Clientes y sedes', 'Catálogos', 'Parámetros'],
    filas: [
      ['Auditoría', 'Acceso completo'],
      ['Operación diaria', 'La realiza el Coordinador'],
    ],
  },
  COORDINADOR: {
    titulo: 'Gestiona',
    chips: ['Solicitudes', 'Asignaciones', 'Prioridades'],
    filas: [
      ['Técnicos, clientes y sedes', 'Solo consulta'],
      ['Tu rol y alcance', 'Los define el Administrador'],
    ],
  },
  TECNICO: {
    titulo: 'Atiende',
    chips: ['Solicitudes asignadas'],
    filas: [
      ['Especialidades y capacidad', 'Las define el Administrador'],
      ['Estados que puedes cambiar', 'En proceso, resuelta, pendiente de información'],
    ],
  },
  CLIENTE: {
    titulo: 'Puedes',
    chips: ['Crear solicitudes', 'Seguir su avance', 'Responder al técnico'],
    filas: [
      ['Empresa y sedes', 'Las registra el Administrador'],
      ['Cancelar una solicitud', 'Antes de que se atienda'],
    ],
  },
};

/** Datos propios del rol que entrega otro módulo (todavía sin endpoint). */
const DATOS_DE_MODULO: Partial<Record<Rol, { titulo: string; detalle: string }>> = {
};

/** A3 / CO8 / T5 / C5 · Mi perfil (común para los cuatro roles). */
export const PerfilPage: React.FC = () => {
  const { user, actualizarUsuario, logout } = useAuth();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState(user?.nombre ?? '');
  const [guardandoNombre, setGuardandoNombre] = useState(false);
  const [avisoNombre, setAvisoNombre] = useState<{ tono: 'correcto' | 'error'; texto: string } | null>(null);

  const [cambiandoPassword, setCambiandoPassword] = useState(false);
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [avisoPassword, setAvisoPassword] = useState<{ tono: 'correcto' | 'error'; texto: string } | null>(null);

  if (!user) return null;

  const permisos = PERMISOS[user.rol];
  const datosModulo = DATOS_DE_MODULO[user.rol];
  const { cumple } = requisitosPassword(nueva, confirmar);

  const guardarNombre = async (e: React.FormEvent) => {
    e.preventDefault();
    setAvisoNombre(null);
    setGuardandoNombre(true);
    try {
      actualizarUsuario(await authService.actualizarPerfil(nombre.trim()));
      setAvisoNombre({ tono: 'correcto', texto: 'Tus datos se guardaron.' });
    } catch (err) {
      setAvisoNombre({ tono: 'error', texto: mensajeDeError(err, 'No se pudo actualizar el nombre') });
    } finally {
      setGuardandoNombre(false);
    }
  };

  const cerrarFormularioPassword = () => {
    setCambiandoPassword(false);
    setActual('');
    setNueva('');
    setConfirmar('');
  };

  const guardarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cumple) return;
    setAvisoPassword(null);
    setGuardandoPassword(true);
    try {
      await authService.cambiarPassword(actual, nueva);
      // El servidor invalida todas las sesiones abiertas con la contraseña anterior, incluida esta.
      guardarAvisoSesion('Tu contraseña se actualizó. Inicia sesión con la nueva contraseña.');
      const destino = rutaLoginPara(user.rol);
      logout();
      navigate(destino, { replace: true });
      return;
    } catch (err) {
      setAvisoPassword({ tono: 'error', texto: mensajeDeError(err, 'No se pudo cambiar la contraseña') });
    } finally {
      setGuardandoPassword(false);
    }
  };

  return (
    <>
      <EncabezadoPagina titulo="Mi perfil" subtitulo="Tus datos, tu acceso y cómo te ve el sistema" />

      <div className="columnas">
        <div className="pila">
          <Tarjeta titulo="Datos personales">
            <div className="perfil__cabecera">
              <Avatar size="xl" />
              <div className="encabezado__textos">
                <span className="titulo-seccion">{user.nombre}</span>
                <span className="encabezado__subtitulo">
                  {NOMBRE_ROL[user.rol]} · {user.email}
                </span>
              </div>
            </div>
            <hr className="tarjeta__divisor" />

            {avisoNombre && <Aviso tono={avisoNombre.tono}>{avisoNombre.texto}</Aviso>}

            <form className="pila" onSubmit={guardarNombre}>
              <div className="rejilla-2">
                <Field label="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} required autoComplete="name" />
                <Field label="Correo de acceso" type="email" value={user.email} disabled />
              </div>
              <p className="nota">El correo es tu usuario para entrar; solo el Administrador puede cambiarlo.</p>
              <div className="fila fila--fin">
                <Button variant="ghost" disabled={nombre === user.nombre || guardandoNombre} onClick={() => setNombre(user.nombre)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={guardandoNombre || nombre.trim() === user.nombre || nombre.trim().length < 2}>
                  {guardandoNombre ? 'Guardando…' : 'Guardar cambios'}
                </Button>
              </div>
            </form>
          </Tarjeta>

          <Tarjeta titulo="Seguridad">
            {avisoPassword && <Aviso tono={avisoPassword.tono}>{avisoPassword.texto}</Aviso>}

            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <span className="etiqueta">Contraseña</span>
                <span className="nota">Cámbiala si crees que alguien más la conoce.</span>
              </div>
              {!cambiandoPassword && (
                <Button variant="secondary" onClick={() => { setAvisoPassword(null); setCambiandoPassword(true); }}>
                  Cambiar contraseña
                </Button>
              )}
            </div>

            {cambiandoPassword && (
              <form className="pila" onSubmit={guardarPassword}>
                <Field label="Contraseña actual" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} required autoFocus />
                <div className="rejilla-2">
                  <Field label="Nueva contraseña" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} required />
                  <Field label="Confirmar nueva contraseña" type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required />
                </div>
                <RequisitosPassword password={nueva} confirmacion={confirmar} />
                <div className="fila fila--fin">
                  <Button variant="ghost" onClick={cerrarFormularioPassword} disabled={guardandoPassword}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={guardandoPassword || !actual || !cumple}>
                    {guardandoPassword ? 'Actualizando…' : 'Actualizar contraseña'}
                  </Button>
                </div>
              </form>
            )}

            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <span className="etiqueta">Sesiones abiertas</span>
                <span className="nota">Equipos con tu sesión iniciada.</span>
              </div>
              <Marcador titulo="La API aún no lista ni cierra las sesiones de otros equipos" />
            </div>
          </Tarjeta>
        </div>

        <div className="pila">
          <Tarjeta titulo="Rol y permisos" extra={<Badge tone="role">{NOMBRE_ROL[user.rol]}</Badge>}>
            <div className="pila pila--sm">
              <span className="nota">{permisos.titulo}</span>
              <div className="perfil__chips">
                {permisos.chips.map((c) => (
                  <Badge key={c}>{c}</Badge>
                ))}
              </div>
            </div>
            <hr className="tarjeta__divisor" />
            <div className="pila pila--sm">
              {permisos.filas.map(([etiqueta, valor]) => (
                <div key={etiqueta} className="fila-dato">
                  <span className="fila-dato__etiqueta">{etiqueta}</span>
                  <span className="fila-dato__valor">{valor}</span>
                </div>
              ))}
            </div>
          </Tarjeta>

          {user.rol === 'TECNICO' && <FichaTecnicaTarjeta tecnicoId={user.tecnicoId} />}

          {user.rol === 'CLIENTE' && <MiEmpresaCard clienteId={user.clienteId} />}

          {datosModulo && (
            <Tarjeta titulo={datosModulo.titulo} extra={<Marcador titulo={datosModulo.detalle} />}>
              <p className="nota">{datosModulo.detalle}</p>
            </Tarjeta>
          )}

          {user.rol === 'ADMIN' && (
            <Tarjeta titulo="Este mes" extra={<Marcador titulo="Indicadores del período: módulo dashboard (Integrante 4)" />}>
              <p className="nota">Tu actividad del mes aparecerá aquí cuando el módulo de reportes la entregue.</p>
            </Tarjeta>
          )}
        </div>
      </div>
    </>
  );
};
