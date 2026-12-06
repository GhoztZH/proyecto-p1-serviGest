import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { ConflictError, ValidationError } from '../../../src/shared/domain/errors.js';
import { CatalogoService } from '../../../src/modules/catalogs/application/catalogo.service.js';
import type { CatalogoRepository, Categoria, Especialidad } from '../../../src/modules/catalogs/domain/catalogo.types.js';

const admin: AuthUser = { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null };
const redes: Especialidad = { id: 1, nombre: 'Redes', descripcion: null, activo: true, total_tecnicos: 2, total_categorias: 1 };
const inactiva: Especialidad = { id: 2, nombre: 'Antigua', descripcion: null, activo: false, total_tecnicos: 0, total_categorias: 0 };
const conectividad: Categoria = {
  id: 5,
  nombre: 'Conectividad',
  descripcion: null,
  especialidad_id: 1,
  especialidad_nombre: 'Redes',
  activo: true,
  total_solicitudes: 12,
};

function makeService() {
  const repo = {
    buscarEspecialidad: vi.fn(async (id: number) => [redes, inactiva].find((e) => e.id === id)),
    eliminarEspecialidad: vi.fn(async () => {}),
    crearCategoria: vi.fn(async () => 9),
    buscarCategoria: vi.fn(async (id: number) => (id === 5 ? conectividad : { ...conectividad, id, total_solicitudes: 0 })),
    eliminarCategoria: vi.fn(async () => {}),
    buscarPrioridad: vi.fn(async () => ({ id: 3, codigo: 'ALTA', nombre: 'Alta', horas_plazo: 8, orden: 3 })),
    actualizarPrioridad: vi.fn(async () => {}),
  } as unknown as CatalogoRepository;
  const audit = { registrar: vi.fn(async () => {}) };
  const service = new CatalogoService(repo, audit, { run: async (w) => w(), afterCommit: vi.fn() });
  return { service, repo, audit };
}

describe('catalogo service', () => {
  it('refuses to delete a specialty or category that is in use, with a clear message', async () => {
    const { service, repo } = makeService();
    await expect(service.eliminarEspecialidad(1, { actor: admin })).rejects.toBeInstanceOf(ConflictError);
    await expect(service.eliminarCategoria(5, { actor: admin })).rejects.toThrow('tiene 12 solicitudes relacionadas');
    expect(repo.eliminarCategoria).not.toHaveBeenCalled();
    await service.eliminarEspecialidad(2, { actor: admin });
    expect(repo.eliminarEspecialidad).toHaveBeenCalledWith(2);
  });

  it('only accepts categories linked to an active specialty', async () => {
    const { service, repo } = makeService();
    await expect(service.crearCategoria({ nombre: 'Vieja', especialidad_id: 2 }, { actor: admin })).rejects.toBeInstanceOf(ValidationError);
    await service.crearCategoria({ nombre: 'Cableado', especialidad_id: 1 }, { actor: admin });
    expect(repo.crearCategoria).toHaveBeenCalledWith({ nombre: 'Cableado', descripcion: null, especialidad_id: 1 });
  });

  it('updates a priority deadline and audits the change', async () => {
    const { service, repo, audit } = makeService();
    await service.actualizarPrioridad(3, { horas_plazo: 12 }, { actor: admin });
    expect(repo.actualizarPrioridad).toHaveBeenCalledWith(3, { horas_plazo: 12 });
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ entidad: 'prioridades', accion: 'ACTUALIZAR' }));
  });
});
