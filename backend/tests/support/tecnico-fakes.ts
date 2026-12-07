import { vi } from 'vitest';
import type { CuentasUsuario } from '../../src/shared/application/ports.js';
import type { Tecnico, TecnicoRepository } from '../../src/modules/technicians/domain/tecnico.types.js';

export const fichaBase: Tecnico = {
  id: 4,
  usuario_id: 11,
  nombre: 'Carlos Vera',
  email: 'carlos@example.test',
  cedula: '0912345675',
  telefono: null,
  disponible: true,
  max_solicitudes_activas: 5,
  carga_actual: 3,
  activo: true,
  especialidades: [{ id: 1, nombre: 'Redes' }],
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
};

/** Repositorio en memoria con un único técnico (id 4) y especialidades activas 1 y 2. */
export function repoTecnicosEnMemoria(ficha: Tecnico = fichaBase, overrides: Partial<TecnicoRepository> = {}) {
  const fichas = new Map<number, Tecnico>([[ficha.id, { ...ficha }]]);
  const nombres: Record<number, string> = { 1: 'Redes', 2: 'Soporte' };
  let siguiente = 20;
  const repo: TecnicoRepository = {
    buscarPorId: vi.fn(async (id: number) => (fichas.has(id) ? { ...fichas.get(id)! } : undefined)),
    cambiarDisponibilidad: vi.fn(async (id: number, disponible: boolean) => {
      fichas.set(id, { ...fichas.get(id)!, disponible });
    }),
    listar: vi.fn(async () => ({ filas: [...fichas.values()], total: fichas.size })),
    existeCedula: vi.fn(async (cedula: string, exceptoId?: number) => [...fichas.values()].some((t) => t.cedula === cedula && t.id !== exceptoId)),
    especialidadesValidas: vi.fn(async (ids: number[]) => ids.every((id) => id in nombres)),
    crear: vi.fn(async (datos) => {
      const id = siguiente++;
      fichas.set(id, {
        ...fichaBase,
        id,
        usuario_id: datos.usuarioId,
        cedula: datos.cedula,
        telefono: datos.telefono,
        max_solicitudes_activas: datos.maxSolicitudesActivas,
        carga_actual: 0,
        especialidades: [],
      });
      return id;
    }),
    actualizar: vi.fn(async (id, cambios) => {
      fichas.set(id, { ...fichas.get(id)!, ...(cambios as Partial<Tecnico>) });
    }),
    reemplazarEspecialidades: vi.fn(async (id, ids) => {
      fichas.set(id, { ...fichas.get(id)!, especialidades: ids.map((e: number) => ({ id: e, nombre: nombres[e]! })) });
    }),
    tieneAsignaciones: vi.fn(async () => false),
    eliminar: vi.fn(async (id: number) => {
      fichas.delete(id);
    }),
    ...overrides,
  };
  return repo;
}

export function cuentasFalsas(): CuentasUsuario {
  return {
    crear: vi.fn(async () => 50),
    actualizar: vi.fn(async () => {}),
    eliminarODesactivar: vi.fn(async () => {}),
    tieneActividad: vi.fn(async () => false),
  };
}
