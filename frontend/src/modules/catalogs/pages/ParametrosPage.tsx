import React, { useEffect, useState } from 'react';
import { FilasSkeleton } from '../../../shared/components/atoms/Skeleton.js';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { PestanasCatalogo } from '../components/PestanasCatalogo.js';
import { catalogoService } from '../services/catalogo.service.js';
import type { Parametro } from '../types/catalogo.types.js';

/** A9 · Parámetros operativos (Administrador). Los valores se validan en la API. */
export const ParametrosPage: React.FC = () => {
  const [parametros, setParametros] = useState<Parametro[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [elegido, setElegido] = useState<Parametro | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    catalogoService
      .parametros()
      .then((p) => {
        if (!vigente) return;
        setParametros(p);
        setError(null);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No se pudieron cargar los parámetros')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [version]);

  const guardado = (mensaje: string) => {
    setAviso(mensaje);
    setElegido(null);
    setVersion((v) => v + 1);
  };

  return (
    <>
      <EncabezadoPagina titulo="Catálogos y parámetros" subtitulo="Reglas de operación que usa el sistema para calcular plazos" />
      <PestanasCatalogo activa="parametros" />
      {aviso && <Aviso tono="correcto">{aviso}</Aviso>}
      {error && (
        <Aviso tono="error" titulo="Error">
          {error}
        </Aviso>
      )}

      <div className="con-panel">
        <div className="con-panel__principal">
          <Tarjeta titulo="Parámetros operativos">
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Clave</th>
                    <th scope="col">Valor</th>
                    <th scope="col">Descripción</th>
                    <th scope="col" className="tabla__acciones">
                      <span className="solo-lectores">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {parametros.length === 0 && cargando ? (
                    <FilasSkeleton filas={4} columnas={4} texto="Cargando parámetros…" />
                  ) : parametros.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="tabla__vacia">
                        No hay parámetros.
                      </td>
                    </tr>
                  ) : (
                    parametros.map((p) => (
                      <tr key={p.clave} className={p.clave === elegido?.clave ? 'tabla__fila--elegida' : undefined}>
                        <td className="tabla__codigo">{p.clave}</td>
                        <td className="tabla__principal">{p.valor}</td>
                        <td>{p.descripcion ?? '—'}</td>
                        <td className="tabla__acciones">
                          <button
                            type="button"
                            className="enlace"
                            aria-label={`Editar ${p.clave}`}
                            onClick={() => {
                              setAviso(null);
                              setElegido(p);
                            }}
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
          </Tarjeta>
        </div>

        {elegido ? (
          <PanelParametro key={elegido.clave} parametro={elegido} alCerrar={() => setElegido(null)} alGuardar={guardado} />
        ) : (
          <aside className="panel-lateral">
            <Tarjeta as="div">
              <div className="estado-vacio">
                <SlidersHorizontal aria-hidden="true" />
                <span className="titulo-tarjeta">Ningún parámetro elegido</span>
                <span>Pulsa “Editar” para cambiar su valor.</span>
              </div>
            </Tarjeta>
          </aside>
        )}
      </div>
    </>
  );
};

function PanelParametro({ parametro, alCerrar, alGuardar }: { parametro: Parametro; alCerrar: () => void; alGuardar: (m: string) => void }) {
  const [valor, setValor] = useState(parametro.valor);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    setCampos({});
    try {
      await catalogoService.actualizarParametro(parametro.clave, valor.trim());
      alGuardar(`${parametro.clave} ahora vale ${valor.trim()}.`);
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo guardar el parámetro'));
      setGuardando(false);
    }
  };

  return (
    <aside className="panel-lateral">
      <Tarjeta titulo="Editar parámetro" as="div">
        {error && <Aviso tono="error">{error}</Aviso>}
        <form className="pila pila--md" onSubmit={enviar} noValidate>
          <Field label="Clave" value={parametro.clave} disabled />
          <Field
            label="Valor"
            inputMode="numeric"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            error={campos.valor}
            helperText={parametro.descripcion ?? undefined}
            required
            autoFocus
          />
          <div className="panel-lateral__acciones">
            <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Tarjeta>
    </aside>
  );
}
