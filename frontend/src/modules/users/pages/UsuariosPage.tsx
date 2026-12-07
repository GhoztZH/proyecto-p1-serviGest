import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { userService } from '../services/user.service.js';
import type { Rol, Usuario } from '../../../shared/types/api.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Pestanas } from '../../../shared/components/molecules/Pestanas.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { FilasSkeleton } from '../../../shared/components/atoms/Skeleton.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { NOMBRE_ROL } from '../../../shared/utils/roles.js';
import { useBusquedaDeUrl } from '../../../shared/hooks/useBusquedaDeUrl.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { PanelUsuario, type ModoPanel } from '../components/PanelUsuario.js';

const POR_PAGINA = 10;

/** Roles del personal (el rol Cliente se administra en Clientes y sedes). */
export const ROLES_PERSONAL: Rol[] = ['ADMIN', 'COORDINADOR', 'TECNICO'];

/**
 * A4 / A6 · Colaboradores (Administrador): el personal de ODÍN (administradores, coordinadores y técnicos).
 * Lista de cuentas con panel lateral de alta y edición: la lista no se pierde de vista.
 * Los clientes NO aparecen aquí: tienen su propio módulo (Clientes y sedes). La pestaña Técnicos lleva a su ficha.
 */
export const UsuariosPage: React.FC = () => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [filtroRol, setFiltroRol] = useState<Rol | ''>('');
  const [filtroEstado, setFiltroEstado] = useState<'' | 'true' | 'false'>('');
  const [version, setVersion] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [panel, setPanel] = useState<ModoPanel>({ modo: 'vacio' });
  const [aviso, setAviso] = useState<string | null>(null);

  // La búsqueda se aplica al dejar de escribir.
  useBusquedaDeUrl(setBusqueda);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    let vigente = true;
    userService
      .listar({
        page: pagina,
        limit: POR_PAGINA,
        q: busquedaAplicada || undefined,
        rol: filtroRol || undefined,
        activo: filtroEstado === '' ? undefined : filtroEstado === 'true',
      })
      .then((res) => {
        if (!vigente) return;
        setUsuarios(res.data);
        setTotal(res.meta.total);
        setTotalPaginas(Math.max(res.meta.totalPages, 1));
        setError(null);
      })
      .catch((err) => {
        if (vigente) setError(mensajeDeError(err, 'No se pudieron cargar los colaboradores'));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [pagina, busquedaAplicada, filtroRol, filtroEstado, version]);

  const recargar = (mensaje: string) => {
    setAviso(mensaje);
    setPanel({ modo: 'vacio' });
    setCargando(true);
    setVersion((v) => v + 1);
  };

  const cambiarFiltro = <T,>(setter: (v: T) => void) => (valor: T) => {
    setCargando(true);
    setPagina(1);
    setter(valor);
  };

  const elegido = panel.modo === 'editar' ? panel.usuario.id : null;

  return (
    <>
      <EncabezadoPagina
        titulo="Colaboradores"
        subtitulo="Personal de ODÍN: administradores, coordinadores y técnicos"
        acciones={
          <Button onClick={() => { setAviso(null); setPanel({ modo: 'crear' }); }}>
            + Nuevo colaborador
          </Button>
        }
      />

      <Pestanas
        etiqueta="Colaboradores"
        activa="colaboradores"
        pestanas={[
          { valor: 'colaboradores', texto: 'Colaboradores', contador: cargando && !usuarios.length ? null : total },
          { valor: 'tecnicos', texto: 'Fichas técnicas', href: '/technicians' },
        ]}
      />

      {aviso && <Aviso tono="correcto">{aviso}</Aviso>}

      <div className="con-panel">
        <div className="con-panel__principal pila pila--md">
          <div className="filtros">
            <div className="filtros__buscar">
              <Search aria-hidden="true" />
              <label htmlFor="buscar-usuarios" className="solo-lectores">
                Buscar colaboradores
              </label>
              <input
                id="buscar-usuarios"
                type="search"
                className="control"
                placeholder="Buscar por nombre o correo…"
                value={busqueda}
                onChange={(e) => {
                  setPagina(1);
                  setBusqueda(e.target.value);
                }}
              />
            </div>
            <select
              className="control"
              aria-label="Filtrar por rol"
              value={filtroRol}
              onChange={(e) => cambiarFiltro(setFiltroRol)(e.target.value as Rol | '')}
            >
              <option value="">Rol: Todos</option>
              {ROLES_PERSONAL.map((r) => (
                <option key={r} value={r}>
                  {NOMBRE_ROL[r]}
                </option>
              ))}
            </select>
            <select
              className="control"
              aria-label="Filtrar por estado"
              value={filtroEstado}
              onChange={(e) => cambiarFiltro(setFiltroEstado)(e.target.value as '' | 'true' | 'false')}
            >
              <option value="">Estado: Todos</option>
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
            </select>
          </div>

          {error && <Aviso tono="error" titulo="Error al cargar">{error}</Aviso>}

          <div className={cargando && usuarios.length ? 'tabla-contenedor recargando' : 'tabla-contenedor'} aria-busy={cargando}>
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Correo de acceso</th>
                  <th scope="col">Rol</th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="solo-lectores">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cargando && !usuarios.length ? (
                  <FilasSkeleton filas={7} columnas={5} texto="Cargando colaboradores…" />
                ) : usuarios.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="tabla__vacia">
                      No hay colaboradores con estos filtros.
                    </td>
                  </tr>
                ) : (
                  usuarios.map((u) => (
                    <tr key={u.id} className={u.id === elegido ? 'tabla__fila--elegida' : undefined}>
                      <td className="tabla__principal">{u.nombre}</td>
                      <td>{u.email}</td>
                      <td>
                        <Badge tone={u.rol === 'ADMIN' ? 'role' : 'neutral'}>{NOMBRE_ROL[u.rol]}</Badge>
                      </td>
                      <td>
                        <Badge tone={u.activo ? 'success' : 'warning'}>{u.activo ? 'Activo' : 'Inactivo'}</Badge>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="enlace"
                          onClick={() => {
                            setAviso(null);
                            setPanel({ modo: 'editar', usuario: u });
                          }}
                          aria-label={`Editar a ${u.nombre}`}
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Paginacion
            ocultar={cargando && !usuarios.length}
            pagina={pagina}
            totalPaginas={totalPaginas}
            mostrando={usuarios.length}
            total={total}
            sufijo="colaboradores"
            alCambiar={(p) => {
              setCargando(true);
              setPagina(p);
            }}
          />
        </div>

        <PanelUsuario
          key={panel.modo === 'editar' ? `editar-${panel.usuario.id}` : panel.modo}
          estado={panel}
          alCerrar={() => setPanel({ modo: 'vacio' })}
          alGuardar={recargar}
        />
      </div>
    </>
  );
};
