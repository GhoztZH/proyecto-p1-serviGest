import React, { useEffect, useId, useRef, useState } from 'react';
import { CargandoEnLinea } from '../../../shared/components/atoms/Spinner.js';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { buscar, MIN_CARACTERES, rutaSolicitudes, type ResultadoBusqueda } from '../services/busqueda.service.js';

/**
 * Búsqueda global de la barra superior (combobox).
 * Escribe ≥ 2 letras → resultados agrupados por módulo según el rol. `/` o Ctrl+K enfocan el campo;
 * ↑ ↓ recorren, Enter abre, Esc cierra. Enter sin selección abre la bandeja de solicitudes filtrada.
 */
export const BuscadorGlobal: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const id = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [cargando, setCargando] = useState(false);
  const [activo, setActivo] = useState(-1);

  const rol = user?.rol;
  const consulta = texto.trim();
  const valida = consulta.length >= MIN_CARACTERES;

  useEffect(() => {
    if (!rol || !valida) {
      setResultados([]);
      setCargando(false);
      return;
    }
    let cancelado = false;
    setCargando(true);
    const t = setTimeout(() => {
      buscar(rol, consulta)
        .then((r) => { if (!cancelado) { setResultados(r); setActivo(-1); } })
        .catch(() => { if (!cancelado) setResultados([]); })
        .finally(() => { if (!cancelado) setCargando(false); });
    }, 300);
    return () => { cancelado = true; clearTimeout(t); };
  }, [rol, consulta, valida]);

  // Atajos de teclado y cierre al hacer clic fuera.
  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable;
      if ((e.key === '/' && !escribiendo) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        campo.current?.focus();
      }
    };
    const fuera = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('keydown', atajo);
    document.addEventListener('mousedown', fuera);
    return () => {
      document.removeEventListener('keydown', atajo);
      document.removeEventListener('mousedown', fuera);
    };
  }, []);

  const ir = (ruta: string) => {
    setAbierto(false);
    setTexto('');
    setResultados([]);
    campo.current?.blur();
    navigate(ruta);
  };

  const alTeclear = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setAbierto(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAbierto(true);
      if (resultados.length === 0) return;
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      setActivo((a) => (a + paso + resultados.length) % resultados.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const elegido = resultados[activo];
      if (elegido) ir(elegido.ruta);
      else if (valida) ir(rutaSolicitudes(consulta));
    }
  };

  if (!user) return null;

  const grupos = resultados.reduce<Record<string, ResultadoBusqueda[]>>((acc, r) => ((acc[r.grupo] ??= []).push(r), acc), {});
  const listaId = `${id}-lista`;
  const mostrarPanel = abierto && valida;

  return (
    <div className="buscador-global" ref={contenedor}>
      <Search aria-hidden="true" />
      <input
        ref={campo}
        type="search"
        role="combobox"
        aria-label="Buscar en el sistema"
        aria-expanded={mostrarPanel}
        aria-controls={listaId}
        aria-activedescendant={activo >= 0 ? `${id}-op-${activo}` : undefined}
        aria-autocomplete="list"
        placeholder="Buscar…  ( / )"
        autoComplete="off"
        value={texto}
        onChange={(e) => { setTexto(e.target.value); setAbierto(true); }}
        onFocus={() => setAbierto(true)}
        onKeyDown={alTeclear}
      />
      {mostrarPanel && (
        <div className="buscador-global__panel" id={listaId} role="listbox" aria-label="Resultados de la búsqueda">
          {cargando && (
            <div className="buscador-global__estado">
              <CargandoEnLinea texto="Buscando…" />
            </div>
          )}
          {!cargando && resultados.length === 0 && <p className="buscador-global__estado">Sin resultados para «{consulta}»</p>}
          {Object.entries(grupos).map(([grupo, filas]) => (
            <div key={grupo} role="group" aria-label={grupo}>
              <p className="buscador-global__grupo">{grupo}</p>
              {filas.map((r) => {
                const indice = resultados.indexOf(r);
                return (
                  <div
                    key={r.clave}
                    id={`${id}-op-${indice}`}
                    role="option"
                    aria-selected={indice === activo}
                    className={indice === activo ? 'buscador-global__opcion buscador-global__opcion--activa' : 'buscador-global__opcion'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => ir(r.ruta)}
                  >
                    <span className="buscador-global__titulo">{r.titulo}</span>
                    {r.detalle && <span className="buscador-global__detalle">{r.detalle}</span>}
                  </div>
                );
              })}
            </div>
          ))}
          {!cargando && (
            <button type="button" className="buscador-global__todas" onClick={() => ir(rutaSolicitudes(consulta))}>
              Ver todas las solicitudes con «{consulta}»
            </button>
          )}
        </div>
      )}
    </div>
  );
};
