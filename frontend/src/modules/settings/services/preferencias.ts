import type { Tema } from '../../../shared/hooks/useTema.js';
import type { Rol } from '../../../shared/types/api.js';

export type TemaElegido = Tema | null;

export interface PreferenciasUsuario {
  idioma: string;
  zonaHoraria: string;
  formatoFecha: 'dd/mm/yyyy' | 'yyyy-mm-dd';
  sedePredeterminada: string;
  paginaInicio: string;
  inactividadMinutos: string;
  avisos: Record<string, boolean>;
  porCorreo: boolean;
}

export interface DefinicionAviso {
  clave: string;
  titulo: string;
  descripcion: string;
}

export const AVISOS_POR_ROL: Record<Rol, DefinicionAviso[]> = {
  CLIENTE: [
    { clave: 'cambiosEstado', titulo: 'Cambios de estado', descripcion: 'Cuando avanza tu solicitud' },
    { clave: 'pideInfo', titulo: 'El técnico pide información', descripcion: 'Para que respondas a tiempo' },
    { clave: 'resuelta', titulo: 'Solicitud resuelta', descripcion: 'Cuando se da por resuelta' },
    { clave: 'recordatorios', titulo: 'Recordatorios de respuesta', descripcion: 'Si no respondes algún pendiente' },
  ],
  COORDINADOR: [
    { clave: 'porAprobar', titulo: 'Solicitudes por aprobar', descripcion: 'Cuando entra una nueva solicitud' },
    { clave: 'limiteCarga', titulo: 'Técnico en su límite de carga', descripcion: 'Al alcanzar el máximo activo' },
    { clave: 'vencidas', titulo: 'Solicitudes vencidas', descripcion: 'Alertas de incumplimiento de SLA' },
    { clave: 'resumenDiario', titulo: 'Resumen diario', descripcion: 'Consolidado operativo del día' },
  ],
  TECNICO: [
    { clave: 'nuevaAsignada', titulo: 'Nueva solicitud asignada', descripcion: 'Cuando coordinación te asigna un caso' },
    { clave: 'antesDeVencer', titulo: 'Recordatorio antes de vencer', descripcion: 'Cuando un plazo está por cumplirse' },
    { clave: 'clienteRespondio', titulo: 'El cliente respondió', descripcion: 'Cuando aporta la información pedida' },
    { clave: 'resumenDiario', titulo: 'Resumen diario', descripcion: 'Pendientes de tu jornada' },
  ],
  ADMIN: [
    { clave: 'accesosFallidos', titulo: 'Accesos fallidos', descripcion: 'Intentos sospechosos de ingreso' },
    { clave: 'cambiosCatalogos', titulo: 'Cambios en catálogos', descripcion: 'Modificaciones en parámetros y SLA' },
    { clave: 'nuevosClientes', titulo: 'Nuevos clientes y sedes', descripcion: 'Altas y cambios de empresas' },
    { clave: 'reporteMensual', titulo: 'Reporte mensual', descripcion: 'Indicadores consolidados del mes' },
  ],
};

export function preferenciasPorDefecto(rol: Rol): PreferenciasUsuario {
  const avisos: Record<string, boolean> = {};
  for (const item of AVISOS_POR_ROL[rol]) {
    avisos[item.clave] = true;
  }
  return {
    idioma: 'es-EC',
    zonaHoraria: 'America/Guayaquil',
    formatoFecha: 'dd/mm/yyyy',
    sedePredeterminada: '',
    paginaInicio: rol === 'TECNICO' ? '/dashboard' : '/dashboard',
    inactividadMinutos: '30',
    avisos,
    porCorreo: true,
  };
}

function claveStorage(userId: number | undefined): string {
  return `servigest.preferencias.${userId ?? 'anon'}`;
}

export function temaGuardadoConfig(): TemaElegido {
  try {
    const valor = localStorage.getItem('tema');
    return valor === 'light' || valor === 'dark' ? valor : null;
  } catch {
    return null;
  }
}

export function leerPreferencias(userId: number | undefined, rol: Rol): PreferenciasUsuario {
  const base = preferenciasPorDefecto(rol);
  try {
    const raw = localStorage.getItem(claveStorage(userId));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PreferenciasUsuario>;
    return {
      ...base,
      ...parsed,
      avisos: { ...base.avisos, ...(parsed.avisos ?? {}) },
    };
  } catch {
    return base;
  }
}

export function guardarPreferencias(userId: number | undefined, prefs: PreferenciasUsuario): void {
  try {
    localStorage.setItem(claveStorage(userId), JSON.stringify(prefs));
  } catch {
    /* almacenamiento no disponible */
  }
}
