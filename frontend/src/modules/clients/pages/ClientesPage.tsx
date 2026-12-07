import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { ButtonLink } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { FilasSkeleton } from '../../../shared/components/atoms/Skeleton.js';
import { Pestanas } from '../../../shared/components/molecules/Pestanas.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { useBusquedaDeUrl } from '../../../shared/hooks/useBusquedaDeUrl.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { PanelCliente, type ModoPanelCliente } from '../components/PanelCliente.js';
import { clienteService } from '../services/cliente.service.js';
import type { Cliente } from '../types/cliente.types.js';
import '../clients.css';

const POR_PAGINA = 10;
type Vista = 'activos' | 'inactivos';

/**
 * A7 · Clientes y sedes (Administrador) y CO6 · Clientes en consulta (Coordinador).
 * El panel lateral muestra los datos y las sedes del cliente elegido.
 */
export const ClientesPage: React.FC = () => {
  const { user } = useAuth();
  const esAdmin = user?.rol === 'ADMIN';

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [totales, setTotales] = useState<Record<Vista, number | null>>({ activos: null, inactivos: null });
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = useState<Vista>('activos');
  const [busqueda, setBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [version, setVersion] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<ModoPanelCliente>({ modo: 'vacio' });
  const [aviso, setAviso] = useState<string | null>(null);

  useBusquedaDeUrl(setBusqueda);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    Promise.all([clienteService.listar({ limit: 1, activo: true }), clienteService.listar({ limit: 1, activo: false })])
      .then(([a, i]) => setTotales({ activos: a.meta.total, inactivos: i.meta.total }))
      .catch(() => setTotales({ activos: null, inactivos: null }));
  }, [version]);

  useEffect(() => {
    let vigente = true;
    clienteService
      .listar({ page: pagina, limit: POR_PAGINA, q: busquedaAplicada || undefined, activo: vista === 'activos' })
      .then((r) => {
        if (!vigente) return;
        setClientes(r.data);
        setTotal(r.meta.total);
        setTotalPaginas(Math.max(r.meta.totalPages, 1));
        setError(null);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No se pudieron cargar los clientes')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [pagina, busquedaAplicada, vista, version]);

  const recargar = (mensaje: string) => {
    setAviso(mensaje);
    setPanel({ modo: 'vacio' });
    setCargando(true);
    setVersion((v) => v + 1);
  };

  const elegido = panel.modo === 'ver' ? panel.id : panel.modo === 'editar' ? panel.cliente.id : null;

  return (
    <>
      <EncabezadoPagina
        titulo="Clientes y sedes"
        subtitulo={
          esAdmin
            ? 'Empresas atendidas y los lugares donde se presta el servicio'
            : 'Consulta de empresas atendidas y sus sedes · las edita el Administrador'
        }
        acciones={esAdmin && <ButtonLink to="/clients/new">+ Nuevo cliente</ButtonLink>}
      />

      <Pestanas
        etiqueta="Estado de los clientes"
        activa={vista}
        alCambiar={(v) => {
          setCargando(true);
          setPagina(1);
          setPanel({ modo: 'vacio' });
          setVista(v as Vista);
        }}
        pestanas={[
          { valor: 'activos', texto: 'Clientes', contador: totales.activos },
          { valor: 'inactivos', texto: 'Inactivos', contador: totales.inactivos },
        ]}
      />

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
                placeholder="Buscar por nombre, identificación o correo…"
                value={busqueda}
                onChange={(e) => {
                  setPagina(1);
                  setBusqueda(e.target.value);
                }}
              />
            </div>
          </div>

          {error && (
            <Aviso tono="error" titulo="Error">
              {error}
            </Aviso>
          )}

          <div className={cargando && clientes.length ? 'tabla-contenedor recargando' : 'tabla-contenedor'} aria-busy={cargando}>
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col">Identificación</th>
                  <th scope="col">Sedes</th>
                  <th scope="col">Solicitudes</th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="solo-lectores">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cargando && !clientes.length ? (
                  <FilasSkeleton filas={6} columnas={6} texto="Cargando clientes…" />
                ) : clientes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="tabla__vacia">
                      No hay clientes en esta vista.
                    </td>
                  </tr>
                ) : (
                  clientes.map((c) => (
                    <tr key={c.id} className={c.id === elegido ? 'tabla__fila--elegida' : undefined}>
                      <td className="tabla__principal">{c.razon_social}</td>
                      <td>{c.identificacion}</td>
                      <td>{c.total_sedes}</td>
                      <td>{c.total_solicitudes}</td>
                      <td>
                        <Badge tone={c.activo ? 'success' : 'warning'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="enlace"
                          aria-label={`${esAdmin ? 'Editar' : 'Ver'} ${c.razon_social}`}
                          onClick={() => {
                            setAviso(null);
                            setPanel({ modo: 'ver', id: c.id });
                          }}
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
            ocultar={cargando && !clientes.length}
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
          key={panel.modo === 'vacio' ? 'vacio' : panel.modo === 'ver' ? `ver-${panel.id}` : `editar-${panel.cliente.id}`}
          estado={panel}
          editable={esAdmin}
          alCerrar={() => setPanel({ modo: 'vacio' })}
          alGuardar={recargar}
          alEditar={(c) => setPanel({ modo: 'editar', cliente: c })}
        />
      </div>
    </>
  );
};
