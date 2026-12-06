import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { Pestanas } from '../../../shared/components/molecules/Pestanas.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { PanelCliente, type ModoPanelCliente } from '../components/PanelCliente.js';
import { clientService } from '../services/client.service.js';
import type { ClienteListado } from '../types/client.types.js';

const POR_PAGINA = 10;

/**
 * A7 / A8 (Administrador) y CO6 (Coordinador, solo consulta):
 * Listado de empresas clientes con búsqueda, filtro de vigencia y panel lateral de detalle/sedes.
 */
export const ClientesPage: React.FC = () => {
  const { role } = useAuth();
  const esAdmin = role === 'ADMIN';

  const [clientes, setClientes] = useState<ClienteListado[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'' | 'true' | 'false'>('');
  const [version, setVersion] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [panel, setPanel] = useState<ModoPanelCliente>({ modo: 'vacio' });
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    let vigente = true;
    clientService
      .listar({
        page: pagina,
        limit: POR_PAGINA,
        q: busquedaAplicada || undefined,
        activo: filtroEstado === '' ? undefined : filtroEstado === 'true',
      })
      .then((res) => {
        if (!vigente) return;
        setClientes(res.data);
        setTotal(res.meta.total);
        setTotalPaginas(Math.max(res.meta.totalPages, 1));
        setError(null);
      })
      .catch((err) => {
        if (vigente) setError(mensajeDeError(err, 'No se pudieron cargar los clientes'));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [pagina, busquedaAplicada, filtroEstado, version]);

  const abrirDetalle = async (clienteId: number, mensaje?: string) => {
    if (!mensaje) setAviso(null);
    setCargandoDetalle(true);
    try {
      const detalle = await clientService.obtener(clienteId);
      setPanel({ modo: 'detalle', cliente: detalle });
      if (mensaje) setAviso(mensaje);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo cargar el detalle del cliente'));
    } finally {
      setCargandoDetalle(false);
    }
  };

  const recargar = (mensaje: string, clienteIdSeleccionado?: number | null) => {
    setAviso(mensaje);
    setCargando(true);
    setVersion((v) => v + 1);
    if (clienteIdSeleccionado) {
      void abrirDetalle(clienteIdSeleccionado, mensaje);
    } else {
      setPanel({ modo: 'vacio' });
    }
  };

  const refrescarDetalle = (clienteId: number, mensaje: string) => {
    setCargando(true);
    setVersion((v) => v + 1);
    void abrirDetalle(clienteId, mensaje);
  };

  const elegido = panel.modo === 'detalle' ? panel.cliente.id : null;

  return (
    <>
      <EncabezadoPagina
        titulo="Clientes y sedes"
        subtitulo={
          esAdmin
            ? 'Empresas atendidas, sus sedes físicas y cuentas de acceso'
            : 'Empresas atendidas y sus sedes · los edita el Administrador'
        }
        acciones={
          esAdmin ? (
            <Button
              onClick={() => {
                setAviso(null);
                setPanel({ modo: 'crear' });
              }}
            >
              + Nuevo cliente
            </Button>
          ) : undefined
        }
      />

      {esAdmin && (
        <Pestanas
          etiqueta="Tipo de cuenta"
          activa="clientes"
          pestanas={[
            { valor: 'usuarios', texto: 'Usuarios', href: '/users' },
            { valor: 'tecnicos', texto: 'Técnicos', href: '/technicians' },
            { valor: 'clientes', texto: 'Clientes', contador: cargando && !clientes.length ? null : total },
          ]}
        />
      )}

      {aviso && <Aviso tono="correcto">{aviso}</Aviso>}

      <div className="con-panel">
        <div className="con-panel__principal pila pila--md">
          <div className="filtros">
            <div className="filtros__buscar">
              <Search aria-hidden="true" />
              <label htmlFor="buscar-clientes" className="solo-lectores">
                Buscar clientes
              </label>
              <input
                id="buscar-clientes"
                type="search"
                className="control"
                placeholder="Buscar por razón social, RUC/cédula o correo…"
                value={busqueda}
                onChange={(e) => {
                  setPagina(1);
                  setBusqueda(e.target.value);
                }}
              />
            </div>

            <select
              className="control"
              aria-label="Filtrar por estado"
              value={filtroEstado}
              onChange={(e) => {
                setCargando(true);
                setPagina(1);
                setFiltroEstado(e.target.value as '' | 'true' | 'false');
              }}
            >
              <option value="">Estado: Todos</option>
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
            </select>
          </div>

          {error && (
            <Aviso tono="error" titulo="Error al cargar">
              {error}
            </Aviso>
          )}

          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Identificación</th>
                  <th scope="col">Razón social</th>
                  <th scope="col">Correo empresarial</th>
                  <th scope="col">Sedes</th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="solo-lectores">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cargando && !clientes.length ? (
                  <tr>
                    <td colSpan={6} className="tabla__vacia">
                      Cargando clientes…
                    </td>
                  </tr>
                ) : clientes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="tabla__vacia">
                      No hay clientes con estos filtros.
                    </td>
                  </tr>
                ) : (
                  clientes.map((c) => (
                    <tr
                      key={c.id}
                      className={[
                        'tabla__fila--interactiva',
                        c.id === elegido && 'tabla__fila--elegida',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => void abrirDetalle(c.id)}
                    >
                      <td className="tabla__codigo">{c.identificacion}</td>
                      <td className="tabla__principal">{c.razon_social}</td>
                      <td>{c.email}</td>
                      <td>
                        <Badge tone="neutral">
                          {c.total_sedes} {c.total_sedes === 1 ? 'sede' : 'sedes'}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={c.activo ? 'success' : 'warning'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="enlace"
                          onClick={(e) => {
                            e.stopPropagation();
                            void abrirDetalle(c.id);
                          }}
                          aria-label={`${esAdmin ? 'Editar' : 'Ver'} a ${c.razon_social}`}
                        >
                          {esAdmin ? 'Editar' : 'Ver'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Paginacion
            pagina={pagina}
            totalPaginas={totalPaginas}
            mostrando={clientes.length}
            total={total}
            sufijo="clientes"
            alCambiar={(p) => {
              setCargando(true);
              setPagina(p);
            }}
          />
        </div>

        <PanelCliente
          key={panel.modo === 'detalle' ? `detalle-${panel.cliente.id}-${panel.cliente.updated_at}-${panel.cliente.sedes.length}` : panel.modo}
          estado={panel}
          puedeEditar={esAdmin}
          cargandoDetalle={cargandoDetalle}
          alCerrar={() => setPanel({ modo: 'vacio' })}
          alGuardar={recargar}
          alRefrescarDetalle={refrescarDetalle}
        />
      </div>
    </>
  );
};
