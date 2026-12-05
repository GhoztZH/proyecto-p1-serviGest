import { describe, expect, it, vi } from 'vitest';
import type { AuditLogger } from '../../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../../src/shared/application/unit-of-work.js';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { ForbiddenError, NotFoundError } from '../../../src/shared/domain/errors.js';
import { TecnicoService } from '../../../src/modules/technicians/application/tecnico.service.js';
import type { Tecnico, TecnicoRepository } from '../../../src/modules/technicians/domain/tecnico.types.js';

const ficha: Tecnico = {
  id: 4,
  usuario_id: 11,
  nombre: 'Carlos Vera',
  email: 'carlos@example.test',
  cedula: '0912345678',
  telefono: null,
  disponible: true,
  max_solicitudes_activas: 5,
  carga_actual: 3,
  activo: true,
  especialidades: [{ id: 1, nombre: 'Redes' }],
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
};

const tecnico: AuthUser = { id: 11, email: 'carlos@example.test', nombre: 'Carlos Vera', rol: 'TECNICO', clienteId: null, tecnicoId: 4 };
const otroTecnico: AuthUser = { ...tecnico, id: 12, tecnicoId: 9 };
const coordinador: AuthUser = { id: 2, email: 'coord@example.test', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null };

function makeService(repoOverrides: Partial<TecnicoRepository> = {}) {
  let actual = { ...ficha };
  const repo: TecnicoRepository = {
    buscarPorId: vi.fn(async (id: number) => (id === ficha.id ? { ...actual } : undefined)),
    cambiarDisponibilidad: vi.fn(async (_id: number, disponible: boolean) => {
      actual = { ...actual, disponible };
    }),
    ...repoOverrides,
  };
  const audit: AuditLogger = { registrar: vi.fn(async () => {}) };
  const uow: UnitOfWork = { run: vi.fn(async (work) => work()), afterCommit: vi.fn() };
  return { service: new TecnicoService(repo, audit, uow), repo, audit, uow };
}

describe('tecnico service', () => {
  it('lets a technician read his own record with current load and specialties', async () => {
    const { service } = makeService();
    await expect(service.obtener(4, tecnico)).resolves.toMatchObject({ id: 4, carga_actual: 3, especialidades: [{ id: 1, nombre: 'Redes' }] });
  });

  it('forbids a technician from reading another technician record', async () => {
    const { service, repo } = makeService();
    await expect(service.obtener(4, otroTecnico)).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.buscarPorId).not.toHaveBeenCalled();
  });

  it('lets management read any record and reports missing ones as not found', async () => {
    const { service } = makeService();
    await expect(service.obtener(4, coordinador)).resolves.toMatchObject({ id: 4 });
    await expect(service.obtener(99, coordinador)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('changes the own availability inside a unit of work and audits before and after', async () => {
    const { service, repo, audit, uow } = makeService();
    const result = await service.cambiarMiDisponibilidad(false, { actor: tecnico, ip: '127.0.0.1' });

    expect(result.disponible).toBe(false);
    expect(uow.run).toHaveBeenCalledOnce();
    expect(repo.cambiarDisponibilidad).toHaveBeenCalledWith(4, false);
    expect(audit.registrar).toHaveBeenCalledWith({
      usuarioId: 11,
      entidad: 'tecnicos',
      entidadId: 4,
      accion: 'CAMBIAR_DISPONIBILIDAD',
      antes: { disponible: true },
      despues: { disponible: false },
      ip: '127.0.0.1',
    });
  });

  it('does not write or audit when the availability does not change', async () => {
    const { service, repo, audit } = makeService();
    await service.cambiarMiDisponibilidad(true, { actor: tecnico });
    expect(repo.cambiarDisponibilidad).not.toHaveBeenCalled();
    expect(audit.registrar).not.toHaveBeenCalled();
  });

  it('rejects availability changes from users without a technician profile', async () => {
    const { service, repo } = makeService();
    await expect(service.cambiarMiDisponibilidad(false, { actor: coordinador })).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.cambiarDisponibilidad).not.toHaveBeenCalled();
  });
});
