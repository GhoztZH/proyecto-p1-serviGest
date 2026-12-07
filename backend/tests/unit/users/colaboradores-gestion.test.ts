import { describe, expect, it, vi } from 'vitest';
import type { AuditLogger } from '../../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../../src/shared/application/unit-of-work.js';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../../src/shared/domain/errors.js';
import { UserService } from '../../../src/modules/users/application/user.service.js';
import type { Usuario, UserRepository } from '../../../src/modules/users/domain/user.types.js';

const actor: AuthUser = { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null };
const usuario = (over: Partial<Usuario> = {}): Usuario => ({
  id: 20, email: 'ana@example.test', nombre: 'Ana', rol: 'COORDINADOR', activo: true, ultimo_acceso: null,
  created_at: new Date('2025-01-01T00:00:00Z'), updated_at: new Date('2025-01-01T00:00:00Z'), ...over,
});

function montar(fila: Usuario | undefined, repoOver: Partial<UserRepository> = {}) {
  const repo = {
    buscarPorId: vi.fn(async () => fila),
    existeEmail: vi.fn(async () => false),
    actualizar: vi.fn(async () => {}),
    contarAdminsActivos: vi.fn(async () => 1),
    eliminarSiSinRastro: vi.fn(async () => true),
    tieneActividad: vi.fn(async () => false),
    ...repoOver,
  } as unknown as UserRepository;
  const audit: AuditLogger = { registrar: vi.fn(async () => {}) };
  const uow: UnitOfWork = { run: vi.fn(async (w) => w()), afterCommit: vi.fn() };
  return { service: new UserService(repo, { hash: vi.fn(), verify: vi.fn() }, audit, uow), repo, audit };
}

describe('eliminar colaborador', () => {
  it('elimina una cuenta sin actividad y lo deja auditado', async () => {
    const { service, repo, audit } = montar(usuario());
    await service.eliminarInterno(20, { actor, ip: '1.1.1.1' });
    expect(repo.eliminarSiSinRastro).toHaveBeenCalledWith(20);
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'ELIMINAR', entidad: 'usuarios', entidadId: 20, usuarioId: 1 }));
  });

  it('con actividad registrada responde 409 HISTORIAL (se ofrece desactivar) y no audita', async () => {
    const { service, audit } = montar(usuario(), { eliminarSiSinRastro: vi.fn(async () => false) });
    const error = await service.eliminarInterno(20, { actor }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictError);
    expect((error as ConflictError).details).toEqual({ motivo: 'HISTORIAL' });
    expect(audit.registrar).not.toHaveBeenCalled();
  });

  it('no permite eliminar la propia cuenta, ni a un cliente, ni a un técnico (se hace desde su ficha)', async () => {
    await expect(montar(usuario({ id: 1 })).service.eliminarInterno(1, { actor })).rejects.toThrow(/propia cuenta/);
    await expect(montar(usuario({ rol: 'CLIENTE' })).service.eliminarInterno(20, { actor })).rejects.toBeInstanceOf(BusinessRuleError);
    const tec = montar(usuario({ rol: 'TECNICO' }));
    const error = await tec.service.eliminarInterno(20, { actor }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictError);
    expect((error as ConflictError).details).toEqual({ motivo: 'TECNICO' });
    expect(tec.repo.eliminarSiSinRastro).not.toHaveBeenCalled();
  });

  it('no elimina al último administrador activo, pero sí a uno si queda otro', async () => {
    const ultimo = montar(usuario({ rol: 'ADMIN' }), { contarAdminsActivos: vi.fn(async () => 0) });
    await expect(ultimo.service.eliminarInterno(20, { actor })).rejects.toThrow(/al menos un administrador activo/);
    expect(ultimo.repo.eliminarSiSinRastro).not.toHaveBeenCalled();
    await expect(montar(usuario({ rol: 'ADMIN' })).service.eliminarInterno(20, { actor })).resolves.toBeUndefined();
    // un administrador ya inactivo no cuenta para la regla
    await expect(montar(usuario({ rol: 'ADMIN', activo: false }), { contarAdminsActivos: vi.fn(async () => 0) }).service.eliminarInterno(20, { actor })).resolves.toBeUndefined();
  });

  it('un usuario inexistente responde 404', async () => {
    await expect(montar(undefined).service.eliminarInterno(99, { actor })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('cambiar el rol de un colaborador', () => {
  it('ADMIN ↔ COORDINADOR: actualiza el rol y audita antes y después', async () => {
    const { service, repo, audit } = montar(usuario({ rol: 'COORDINADOR' }));
    await service.actualizarInterno(20, { rol: 'ADMIN' }, { actor });
    expect(repo.actualizar).toHaveBeenCalledWith(20, { rol: 'ADMIN' });
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'ACTUALIZAR', antes: expect.objectContaining({ rol: 'COORDINADOR' }) }));
  });

  it('enviar el mismo rol no es un cambio: no aplica ninguna regla', async () => {
    const { service } = montar(usuario({ id: 1, rol: 'ADMIN' }));
    await expect(service.actualizarInterno(1, { rol: 'ADMIN', nombre: 'Nuevo nombre' }, { actor })).resolves.toBeDefined();
  });

  it('no puede cambiarse el propio rol', async () => {
    await expect(montar(usuario({ id: 1, rol: 'ADMIN' })).service.actualizarInterno(1, { rol: 'COORDINADOR' }, { actor })).rejects.toThrow(/propio rol/);
  });

  it('el rol de un técnico o de un cliente no se cambia desde Colaboradores', async () => {
    const tec = await montar(usuario({ rol: 'TECNICO' })).service.actualizarInterno(20, { rol: 'ADMIN' }, { actor }).catch((e: unknown) => e);
    expect((tec as Error).message).toMatch(/rol de un técnico no se cambia/);
    const cli = await montar(usuario({ rol: 'CLIENTE' })).service.actualizarInterno(20, { rol: 'ADMIN' }, { actor }).catch((e: unknown) => e);
    expect((cli as Error).message).toMatch(/rol de un cliente/);
  });

  it('no puede degradarse al último administrador activo', async () => {
    const { service, repo } = montar(usuario({ rol: 'ADMIN' }), { contarAdminsActivos: vi.fn(async () => 0) });
    await expect(service.actualizarInterno(20, { rol: 'COORDINADOR' }, { actor })).rejects.toThrow(/al menos un administrador activo/);
    expect(repo.actualizar).not.toHaveBeenCalled();
  });
});
