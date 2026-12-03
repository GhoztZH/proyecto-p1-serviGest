import {
  BookOpen,
  Building2,
  ChartColumn,
  ChartNoAxesGantt,
  CircleHelp,
  ClipboardList,
  FilePlus2,
  LayoutGrid,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  ToggleLeft,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Rol } from '../../types/api.js';

/**
 * Menú lateral por rol (docs/design/design-system.md §5.1).
 * Las notificaciones NO van aquí: solo en la campana de la barra superior.
 * Para agregar una pantalla de tu módulo, añade su ítem en el grupo correcto del rol.
 */
export interface ItemMenu {
  texto: string;
  ruta: string;
  icono: LucideIcon;
  /** Otras rutas que también marcan este ítem como activo. */
  tambien?: string[];
}

export interface GrupoMenu {
  titulo: string;
  items: ItemMenu[];
}

const PERFIL: ItemMenu = { texto: 'Mi perfil', ruta: '/profile', icono: User };
const CONFIGURACION: ItemMenu = { texto: 'Configuración', ruta: '/settings', icono: Settings };

export const MENU_POR_ROL: Record<Rol, GrupoMenu[]> = {
  ADMIN: [
    {
      titulo: 'Seguimiento',
      items: [
        { texto: 'Reportes', ruta: '/dashboard', icono: ChartColumn },
        { texto: 'Solicitudes', ruta: '/requests', icono: ClipboardList },
      ],
    },
    {
      titulo: 'Administración',
      items: [
        { texto: 'Usuarios y técnicos', ruta: '/users', icono: Users, tambien: ['/technicians'] },
        { texto: 'Clientes y sedes', ruta: '/clients', icono: Building2 },
        { texto: 'Catálogos', ruta: '/catalogs', icono: BookOpen },
        { texto: 'Parámetros', ruta: '/parameters', icono: SlidersHorizontal },
        { texto: 'Auditoría', ruta: '/audit', icono: ShieldCheck },
      ],
    },
    { titulo: 'Cuenta', items: [PERFIL, CONFIGURACION] },
  ],
  COORDINADOR: [
    {
      titulo: 'Operación',
      items: [
        { texto: 'Dashboard', ruta: '/dashboard', icono: ChartColumn },
        { texto: 'Solicitudes', ruta: '/requests', icono: ClipboardList },
        { texto: 'Carga del equipo', ruta: '/workload', icono: ChartNoAxesGantt },
      ],
    },
    {
      titulo: 'Consulta',
      items: [
        { texto: 'Técnicos', ruta: '/technicians', icono: Users },
        { texto: 'Clientes y sedes', ruta: '/clients', icono: Building2 },
      ],
    },
    { titulo: 'Cuenta', items: [PERFIL, CONFIGURACION] },
  ],
  TECNICO: [
    {
      titulo: 'Mi trabajo',
      items: [
        { texto: 'Mi panel', ruta: '/dashboard', icono: LayoutGrid },
        { texto: 'Mis solicitudes', ruta: '/requests', icono: ClipboardList },
      ],
    },
    {
      titulo: 'Cuenta',
      items: [PERFIL, { texto: 'Disponibilidad', ruta: '/availability', icono: ToggleLeft }, CONFIGURACION],
    },
  ],
  CLIENTE: [
    {
      titulo: 'Mis solicitudes',
      items: [
        { texto: 'Mis solicitudes', ruta: '/requests', icono: ClipboardList },
        { texto: 'Nueva solicitud', ruta: '/requests/new', icono: FilePlus2 },
      ],
    },
    {
      titulo: 'Cuenta',
      items: [PERFIL, { texto: 'Ayuda', ruta: '/help', icono: CircleHelp }, CONFIGURACION],
    },
  ],
};

/** Ítem activo: el de ruta más larga que sea prefijo de la ruta actual. */
export function itemActivo(rol: Rol, ruta: string): ItemMenu | undefined {
  const items = MENU_POR_ROL[rol].flatMap((g) => g.items);
  const coincide = (base: string) => ruta === base || ruta.startsWith(`${base}/`);
  const largo = (i: ItemMenu) => Math.max(...[i.ruta, ...(i.tambien ?? [])].filter(coincide).map((r) => r.length));
  return items
    .filter((i) => [i.ruta, ...(i.tambien ?? [])].some(coincide))
    .sort((a, b) => largo(b) - largo(a))[0];
}
