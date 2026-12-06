import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { guardarTema } from '../../../shared/hooks/useTema.js';
import { clienteService } from '../../clients/services/cliente.service.js';
import type { Sede } from '../../clients/types/cliente.types.js';
import {
  AVISOS_POR_ROL,
  guardarPreferencias,
  leerPreferencias,
  preferenciasPorDefecto,
  temaGuardadoConfig,
  type PreferenciasUsuario,
  type TemaElegido,
} from '../services/preferencias.js';
import '../settings.css';

const OPCIONES_TEMA: { valor: TemaElegido; titulo: string; detalle: string; icono: React.ElementType; darkPreview?: boolean }[] = [
  { valor: 'light', titulo: 'Claro', detalle: 'Fondo claro', icono: Sun },
  { valor: 'dark', titulo: 'Oscuro', detalle: 'Fondo oscuro', icono: Moon, darkPreview: true },
  { valor: null, titulo: 'Sistema', detalle: 'Según tu equipo', icono: Monitor },
];

/**
 * A11 / CO9 / T6 / C7 · Configuración personal:
 * Apariencia (Claro / Oscuro / Sistema), preferencias del rol y canal de avisos.
 */
export const ConfiguracionPage: React.FC = () => {
  const { user, role } = useAuth();
  const rolActual = role ?? 'CLIENTE';

  const [temaGuardadoInicial, setTemaGuardadoInicial] = useState<TemaElegido>(() => temaGuardadoConfig());
  const [tema, setTema] = useState<TemaElegido>(() => temaGuardadoConfig());

  const [prefsGuardadas, setPrefsGuardadas] = useState<PreferenciasUsuario>(() => leerPreferencias(user?.id, rolActual));
  const [prefs, setPrefs] = useState<PreferenciasUsuario>(() => leerPreferencias(user?.id, rolActual));

  const [sedes, setSedes] = useState<Sede[]>([]);
  const [cargandoSedes, setCargandoSedes] = useState(rolActual === 'CLIENTE' && Boolean(user?.clienteId));
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (rolActual !== 'CLIENTE' || !user?.clienteId) {
      return;
    }
    let vigente = true;
    clienteService
      .listarSedes(user.clienteId)
      .then((lista) => {
        if (vigente) setSedes(lista.filter((s) => s.activo !== false));
      })
      .catch(() => {
        if (vigente) setSedes([]);
      })
      .finally(() => {
        if (vigente) setCargandoSedes(false);
      });
    return () => {
      vigente = false;
    };
  }, [rolActual, user?.clienteId]);

  const hayCambios =
    tema !== temaGuardadoInicial || JSON.stringify(prefs) !== JSON.stringify(prefsGuardadas);

  const seleccionarTema = (valor: TemaElegido) => {
    setAviso(null);
    setTema(valor);
    guardarTema(valor);
  };

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    guardarTema(tema);
    guardarPreferencias(user?.id, prefs);
    setTemaGuardadoInicial(tema);
    setPrefsGuardadas(prefs);
    setAviso('Tus preferencias se guardaron en este equipo.');
  };

  const cancelar = () => {
    setTema(temaGuardadoInicial);
    guardarTema(temaGuardadoInicial);
    setPrefs(prefsGuardadas);
    setAviso(null);
  };

  const restablecer = () => {
    const porDefecto = preferenciasPorDefecto(rolActual);
    setTema(null);
    guardarTema(null);
    setPrefs(porDefecto);
    guardarPreferencias(user?.id, porDefecto);
    setTemaGuardadoInicial(null);
    setPrefsGuardadas(porDefecto);
    setAviso('Se restablecieron los valores predeterminados.');
  };

  const definicionAvisos = AVISOS_POR_ROL[rolActual];

  return (
    <>
      <EncabezadoPagina
        titulo="Configuración"
        subtitulo="Preferencias de tu cuenta y de la aplicación"
      />

      {aviso && <Aviso tono="correcto">{aviso}</Aviso>}

      <form className="config-rejilla" onSubmit={guardar}>
        <div className="pila">
          <Tarjeta titulo="Apariencia">
            <span className="nota">Tema de la aplicación</span>
            <div className="temas-rejilla" role="radiogroup" aria-label="Tema de la aplicación">
              {OPCIONES_TEMA.map((op) => {
                const Icono = op.icono;
                const elegida = tema === op.valor;
                return (
                  <button
                    key={op.titulo}
                    type="button"
                    role="radio"
                    aria-checked={elegida}
                    className={['opcion-tema', elegida && 'opcion-tema--elegida'].filter(Boolean).join(' ')}
                    onClick={() => seleccionarTema(op.valor)}
                  >
                    <div
                      className="opcion-tema__muestra"
                      data-theme={op.darkPreview ? 'dark' : undefined}
                      aria-hidden="true"
                    >
                      <Icono />
                    </div>
                    <div className="opcion-tema__pie">
                      <span className="opcion-tema__radio" aria-hidden="true" />
                      <span>{op.titulo}</span>
                    </div>
                    <span className="nota">{op.detalle}</span>
                  </button>
                );
              })}
            </div>
          </Tarjeta>

          <Tarjeta titulo="Preferencias">
            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <label htmlFor="pref-idioma" className="fila-ajuste__titulo">
                  Idioma
                </label>
                <span className="nota">Cómo ves los textos y las fechas</span>
              </div>
              <select
                id="pref-idioma"
                className="control fila-ajuste__control"
                value={prefs.idioma}
                onChange={(e) => {
                  setAviso(null);
                  setPrefs((p) => ({ ...p, idioma: e.target.value }));
                }}
              >
                <option value="es-EC">Español (Ecuador)</option>
                <option value="es-419">Español (Latinoamérica)</option>
              </select>
            </div>

            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <label htmlFor="pref-zona" className="fila-ajuste__titulo">
                  Zona horaria
                </label>
                <span className="nota">Para mostrar fechas y plazos</span>
              </div>
              <select
                id="pref-zona"
                className="control fila-ajuste__control"
                value={prefs.zonaHoraria}
                onChange={(e) => {
                  setAviso(null);
                  setPrefs((p) => ({ ...p, zonaHoraria: e.target.value }));
                }}
              >
                <option value="America/Guayaquil">(GMT-5) Guayaquil</option>
                <option value="America/Bogota">(GMT-5) Bogotá / Lima</option>
              </select>
            </div>

            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <label htmlFor="pref-fecha" className="fila-ajuste__titulo">
                  Formato de fecha
                </label>
                <span className="nota">Cómo se escriben las fechas</span>
              </div>
              <select
                id="pref-fecha"
                className="control fila-ajuste__control"
                value={prefs.formatoFecha}
                onChange={(e) => {
                  setAviso(null);
                  setPrefs((p) => ({ ...p, formatoFecha: e.target.value as 'dd/mm/yyyy' | 'yyyy-mm-dd' }));
                }}
              >
                <option value="dd/mm/yyyy">dd/mm/aaaa</option>
                <option value="yyyy-mm-dd">aaaa-mm-dd</option>
              </select>
            </div>

            {rolActual === 'CLIENTE' && (
              <div className="fila-ajuste">
                <div className="fila-ajuste__textos">
                  <label htmlFor="pref-sede" className="fila-ajuste__titulo">
                    Sede predeterminada
                  </label>
                  <span className="nota">Se elige sola al crear una solicitud</span>
                </div>
                <select
                  id="pref-sede"
                  className="control fila-ajuste__control"
                  disabled={cargandoSedes}
                  value={prefs.sedePredeterminada}
                  onChange={(e) => {
                    setAviso(null);
                    setPrefs((p) => ({ ...p, sedePredeterminada: e.target.value }));
                  }}
                >
                  <option value="">
                    {cargandoSedes ? 'Cargando sedes…' : sedes.length ? 'Sin sede predeterminada' : 'Sin sedes registradas'}
                  </option>
                  {sedes.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {rolActual === 'ADMIN' && (
              <div className="fila-ajuste">
                <div className="fila-ajuste__textos">
                  <label htmlFor="pref-inactividad" className="fila-ajuste__titulo">
                    Cierre por inactividad
                  </label>
                  <span className="nota">Tiempo antes de pedir nuevo ingreso</span>
                </div>
                <select
                  id="pref-inactividad"
                  className="control fila-ajuste__control"
                  value={prefs.inactividadMinutos}
                  onChange={(e) => {
                    setAviso(null);
                    setPrefs((p) => ({ ...p, inactividadMinutos: e.target.value }));
                  }}
                >
                  <option value="15">15 minutos</option>
                  <option value="30">30 minutos</option>
                  <option value="60">60 minutos</option>
                </select>
              </div>
            )}

            {(rolActual === 'COORDINADOR' || rolActual === 'TECNICO') && (
              <div className="fila-ajuste">
                <div className="fila-ajuste__textos">
                  <label htmlFor="pref-inicio" className="fila-ajuste__titulo">
                    Página de inicio
                  </label>
                  <span className="nota">Primera pantalla al iniciar sesión</span>
                </div>
                <select
                  id="pref-inicio"
                  className="control fila-ajuste__control"
                  value={prefs.paginaInicio}
                  onChange={(e) => {
                    setAviso(null);
                    setPrefs((p) => ({ ...p, paginaInicio: e.target.value }));
                  }}
                >
                  <option value="/dashboard">{rolActual === 'COORDINADOR' ? 'Dashboard operativo' : 'Mi panel'}</option>
                  <option value="/requests">{rolActual === 'COORDINADOR' ? 'Bandeja de solicitudes' : 'Mis solicitudes'}</option>
                </select>
              </div>
            )}
          </Tarjeta>

          <div className="fila fila--fin">
            <Button variant="ghost" onClick={restablecer}>
              Restablecer valores
            </Button>
            <Button variant="ghost" onClick={cancelar} disabled={!hayCambios}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!hayCambios}>
              Guardar cambios
            </Button>
          </div>
        </div>

        <div className="pila">
          <Tarjeta titulo="Qué avisos quiero recibir">
            {definicionAvisos.map((item) => {
              const idControl = `aviso-${item.clave}`;
              return (
                <div key={item.clave} className="fila-ajuste">
                  <div className="fila-ajuste__textos">
                    <label htmlFor={idControl} className="fila-ajuste__titulo">
                      {item.titulo}
                    </label>
                    <span className="nota">{item.descripcion}</span>
                  </div>
                  <Interruptor
                    id={idControl}
                    activo={Boolean(prefs.avisos[item.clave])}
                    alCambiar={(valor) => {
                      setAviso(null);
                      setPrefs((p) => ({ ...p, avisos: { ...p.avisos, [item.clave]: valor } }));
                    }}
                    etiqueta={item.titulo}
                  />
                </div>
              );
            })}
          </Tarjeta>

          <Tarjeta titulo="Cómo los recibo">
            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <label htmlFor="canal-plataforma" className="fila-ajuste__titulo">
                  En la plataforma
                </label>
                <span className="nota">Siempre activo en la campana de la barra superior</span>
              </div>
              <Interruptor
                id="canal-plataforma"
                activo={true}
                disabled
                alCambiar={() => undefined}
                etiqueta="En la plataforma"
              />
            </div>

            <div className="fila-ajuste">
              <div className="fila-ajuste__textos">
                <label htmlFor="canal-correo" className="fila-ajuste__titulo">
                  Por correo electrónico
                </label>
                <span className="nota">A tu correo de acceso</span>
              </div>
              <Interruptor
                id="canal-correo"
                activo={prefs.porCorreo}
                alCambiar={(valor) => {
                  setAviso(null);
                  setPrefs((p) => ({ ...p, porCorreo: valor }));
                }}
                etiqueta="Por correo electrónico"
              />
            </div>
          </Tarjeta>
        </div>
      </form>
    </>
  );
};
