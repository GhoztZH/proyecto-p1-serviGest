import { api } from '../../../shared/api/client.js';
import type { Pagina, Rol } from '../../../shared/types/api.js';

export type Grupo = 'Solicitudes' | 'Clientes' | 'Técnicos' | 'Usuarios';

export interface ResultadoBusqueda {
  grupo: Grupo;
  clave: string;
  titulo: string;
  detalle: string;
  ruta: string;
}

export const MIN_CARACTERES = 2;
export const POR_GRUPO = 5;

const enc = encodeURIComponent;

/** Ruta del listado de solicitudes ya filtrado por el texto buscado. */
export const rutaSolicitudes = (q: string) => `/requests?q=${enc(q)}`;

/** Grupos que cada rol puede consultar (los mismos que ya permiten los endpoints de cada módulo). */
export function gruposPermitidos(rol: Rol): Grupo[] {
  if (rol === 'ADMIN') return ['Solicitudes', 'Clientes', 'Técnicos', 'Usuarios'];
  if (rol === 'COORDINADOR') return ['Solicitudes', 'Clientes', 'Técnicos'];
  return ['Solicitudes'];
}

type Fila = Record<string, unknown>;
const texto = (v: unknown) => (typeof v === 'string' ? v : '');

/** Convierte las filas de cada API en resultados navegables. Función pura (probada aparte). */
export function aResultados(grupo: Grupo, filas: Fila[], q: string): ResultadoBusqueda[] {
  return filas.slice(0, POR_GRUPO).map((f) => {
    switch (grupo) {
      case 'Solicitudes':
        return { grupo, clave: `s${f.id}`, titulo: `${texto(f.codigo)} · ${texto(f.titulo)}`, detalle: texto(f.cliente_nombre), ruta: `/requests/${f.id}` };
      case 'Clientes':
        return { grupo, clave: `c${f.id}`, titulo: texto(f.razon_social), detalle: texto(f.identificacion), ruta: `/clients?q=${enc(q)}` };
      case 'Técnicos':
        return { grupo, clave: `t${f.id}`, titulo: texto(f.nombre), detalle: texto(f.email), ruta: `/technicians?q=${enc(q)}` };
      case 'Usuarios':
        return { grupo, clave: `u${f.id}`, titulo: texto(f.nombre), detalle: `${texto(f.email)} · ${texto(f.rol)}`, ruta: `/users?q=${enc(q)}` };
    }
  });
}

const ENDPOINT: Record<Grupo, string> = { Solicitudes: '/solicitudes', Clientes: '/clientes', Técnicos: '/tecnicos', Usuarios: '/usuarios' };

/**
 * Busca en los módulos que el rol puede ver. Cada grupo es independiente: si uno falla, los demás se muestran.
 * Devuelve los resultados agrupados en el orden de `gruposPermitidos`.
 */
export async function buscar(rol: Rol, consulta: string): Promise<ResultadoBusqueda[]> {
  const q = consulta.trim();
  if (q.length < MIN_CARACTERES) return [];
  const grupos = gruposPermitidos(rol);
  const respuestas = await Promise.allSettled(
    grupos.map((g) => api.get<Pagina<Fila>>(ENDPOINT[g], { params: { q, limit: POR_GRUPO, page: 1 }, silencioso: true }).then((r) => r.data.data)),
  );
  return respuestas.flatMap((r, i) => (r.status === 'fulfilled' ? aResultados(grupos[i]!, r.value, q) : []));
}
