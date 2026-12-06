import { describe, expect, it, vi } from 'vitest';
import type { AuditLogger } from '../../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../../src/shared/application/unit-of-work.js';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../src/shared/domain/errors.js';
import { TecnicoService } from '../../../src/modules/technicians/application/tecnico.service.js';
import type { TecnicoRepository } from '../../../src/modules/technicians/domain/tecnico.types.js';
import { cuentasFalsas, fichaBase, repoTecnicosEnMemoria } from '../../support/tecnico-fakes.js';

const ficha = fichaBase;

const tecnico: AuthUser = { id: 11, email: 'carlos@example.test', nombre: 'Carlos Vera', rol: 'TECNICO', clienteId: null, tecnicoId: 4 };
const otroTecnico: AuthUser = { ...tecnico, id: 12, tecnicoId: 9 };
const coordinador: AuthUser = { id: 2, email: 'coord@example.test', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null };

const admin: AuthUser = { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null };

function makeService(repoOverrides: Partial<TecnicoRepository> = {}) {
  const repo = repoTecnicosEnMemoria(ficha, repoOverrides);
  const audit: AuditLogger = { registrar: vi.fn(async () => {}) };
  const uow: UnitOfWork = { run: vi.fn(async (work) => work()), afterCommit: vi.fn() };
  const cuentas = cuentasFalsas();
  return { service: new TecnicoService(repo, audit, uow, cuentas), repo, audit, uow, cuentas };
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

  it('creates the access account and the record with its specialties in one unit of work', async () => {
    const { service, cuentas, repo, uow } = makeService();
    const creado = await service.crear(
      { nombre: 'Ana Ruiz', email: 'ana@example.test', password: 'Segura2026', cedula: '1710034065', especialidades: [1, 2] },
      { actor: admin },
    );
    expect(uow.run).toHaveBeenCalledOnce();
    expect(cuentas.crear).toHaveBeenCalledWith({ email: 'ana@example.test', password: 'Segura2026', nombre: 'Ana Ruiz', rol: 'TECNICO' });
    expect(repo.crear).toHaveBeenCalledWith({ usuarioId: 50, cedula: '1710034065', telefono: null, maxSolicitudesActivas: 5 });
    expect(creado.especialidades.map((e) => e.id)).toEqual([1, 2]);
  });

  it('rejects an invalid cedula, a repeated cedula and unknown specialties', async () => {
    const { service, cuentas } = makeService();
    const base = { nombre: 'Ana Ruiz', email: 'ana@example.test', password: 'Segura2026', especialidades: [1] };
    await expect(service.crear({ ...base, cedula: '1710034066' }, { actor: admin })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.crear({ ...base, cedula: ficha.cedula }, { actor: admin })).rejects.toBeInstanceOf(ConflictError);
    await expect(service.crear({ ...base, cedula: '1710034065', especialidades: [9] }, { actor: admin })).rejects.toBeInstanceOf(ValidationError);
    expect(cuentas.crear).not.toHaveBeenCalled();
  });

  it('updates load, specialties and deactivates the linked account', async () => {
    const { service, cuentas, audit } = makeService();
    const r = await service.actualizar(4, { max_solicitudes_activas: 8, especialidades: [2], activo: false }, { actor: admin });
    expect(r).toMatchObject({ max_solicitudes_activas: 8, activo: false, especialidades: [{ id: 2, nombre: 'Soporte' }] });
    expect(cuentas.actualizar).toHaveBeenCalledWith(11, { nombre: undefined, email: undefined, activo: false });
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'ACTUALIZAR', entidad: 'tecnicos', entidadId: 4 }));
  });

  it('deletes only technicians without assignments', async () => {
    const conAsignaciones = makeService({ tieneAsignaciones: vi.fn(async () => true) });
    await expect(conAsignaciones.service.eliminar(4, { actor: admin })).rejects.toBeInstanceOf(ConflictError);
    expect(conAsignaciones.repo.eliminar).not.toHaveBeenCalled();

    const { service, repo, cuentas } = makeService();
    await service.eliminar(4, { actor: admin });
    expect(repo.eliminar).toHaveBeenCalledWith(4);
    expect(cuentas.eliminarODesactivar).toHaveBeenCalledWith(11);
  });
});
