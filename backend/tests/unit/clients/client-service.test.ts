import { describe, expect, it, vi } from 'vitest';
import type { AuditLogger, CuentasUsuario } from '../../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../../src/shared/application/unit-of-work.js';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/shared/domain/errors.js';
import type { ClienteDetalle, ClientRepository, Sede } from '../../../src/modules/clients/domain/client.types.js';
import { ClientService } from '../../../src/modules/clients/application/client.service.js';

const adminActor: AuthUser = {
  id: 1,
  email: 'admin@servigest.ec',
  nombre: 'Admin',
  rol: 'ADMIN',
  clienteId: null,
  tecnicoId: null,
};

const sedeBase: Sede = {
  id: 10,
  cliente_id: 7,
  nombre: 'Matriz',
  direccion: 'Av. Principal 100',
  activo: true,
  created_at: new Date('2026-01-01T00:00:00Z'),
};

const clienteBase: ClienteDetalle = {
  id: 7,
  usuario_id: 42,
  identificacion: '0999999999001',
  razon_social: 'Empresa Demo S.A.',
  email: 'contacto@empresademo.ec',
  telefono: '042000000',
  direccion: 'Av. Principal 100',
  activo: true,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z'),
  cuenta_email: 'cliente@servigest.ec',
  cuenta_activo: true,
  sedes: [sedeBase],
};

function makeRepo(overrides: Partial<ClientRepository> = {}): ClientRepository {
  return {
    listar: vi.fn(async () => ({ filas: [], total: 0 })),
    buscarPorId: vi.fn(async () => clienteBase),
    existeIdentificacion: vi.fn(async () => false),
    crear: vi.fn(async () => clienteBase.id),
    actualizar: vi.fn(async () => {}),
    tieneSolicitudes: vi.fn(async () => false),
    eliminar: vi.fn(async () => {}),
    listarSedes: vi.fn(async () => [sedeBase]),
    buscarSede: vi.fn(async () => sedeBase),
    existeNombreSede: vi.fn(async () => false),
    crearSede: vi.fn(async () => sedeBase),
    actualizarSede: vi.fn(async () => sedeBase),
    sedeTieneSolicitudes: vi.fn(async () => false),
    eliminarSede: vi.fn(async () => {}),
    ...overrides,
  };
}

function makeDeps(repoOverrides: Partial<ClientRepository> = {}) {
  const repo = makeRepo(repoOverrides);
  const cuentas: CuentasUsuario = {
    crear: vi.fn(async () => 42),
    actualizar: vi.fn(async () => {}),
    eliminarODesactivar: vi.fn(async () => {}),
  };
  const audit: AuditLogger = { registrar: vi.fn(async () => {}) };
  const uow: UnitOfWork = {
    run: vi.fn(async (work) => work()),
    afterCommit: vi.fn(),
  };
  const service = new ClientService(repo, cuentas, audit, uow);
  return { repo, cuentas, audit, uow, service };
}

describe('client service', () => {
  it('creates a client with initial sedes, optional user account, and audit log in one unit of work', async () => {
    const { repo, cuentas, audit, uow, service } = makeDeps();

    const creado = await service.crear(
      {
        identificacion: '0999999999001',
        razon_social: 'Empresa Demo S.A.',
        email: 'contacto@empresademo.ec',
        telefono: '042000000',
        direccion: 'Av. Principal 100',
        sedes: [{ nombre: 'Matriz', direccion: 'Av. Principal 100' }],
        cuenta: { email: 'cliente@servigest.ec', password: 'Servigest2026' },
      },
      { actor: adminActor, ip: '127.0.0.1' },
    );

    expect(creado).toEqual(clienteBase);
    expect(uow.run).toHaveBeenCalledOnce();
    expect(cuentas.crear).toHaveBeenCalledWith({
      email: 'cliente@servigest.ec',
      password: 'Servigest2026',
      nombre: 'Empresa Demo S.A.',
      rol: 'CLIENTE',
    });
    expect(repo.crear).toHaveBeenCalledWith(expect.objectContaining({ usuarioId: 42, identificacion: '0999999999001' }));
    expect(repo.crearSede).toHaveBeenCalledWith(7, { nombre: 'Matriz', direccion: 'Av. Principal 100' });
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ entidad: 'clientes', accion: 'CREAR', entidadId: 7 }));
  });

  it('rejects invalid identification and duplicate identification', async () => {
    const { service } = makeDeps({ existeIdentificacion: vi.fn(async () => true) });

    await expect(
      service.crear(
        { identificacion: '0999999998001', razon_social: 'Bad RUC', email: 'a@b.ec' },
        { actor: adminActor },
      ),
    ).rejects.toThrow(ValidationError);

    await expect(
      service.crear(
        { identificacion: '0999999999001', razon_social: 'Duplicado', email: 'a@b.ec' },
        { actor: adminActor },
      ),
    ).rejects.toThrow(ConflictError);
  });

  it('restricts CLIENTE role to viewing only its own company and branches', async () => {
    const { service } = makeDeps();
    const clienteActor: AuthUser = {
      id: 42,
      email: 'cliente@servigest.ec',
      nombre: 'Cliente',
      rol: 'CLIENTE',
      clienteId: 7,
      tecnicoId: null,
    };

    await expect(service.obtener(7, clienteActor)).resolves.toEqual(clienteBase);
    await expect(service.obtener(99, clienteActor)).rejects.toThrow(NotFoundError);
    await expect(service.listarSedes(99, clienteActor)).rejects.toThrow(NotFoundError);
  });

  it('deactivates linked user account when deactivating the client', async () => {
    const { repo, cuentas, service } = makeDeps();

    await service.actualizar(7, { activo: false }, { actor: adminActor });

    expect(repo.actualizar).toHaveBeenCalledWith(7, { activo: false });
    expect(cuentas.actualizar).toHaveBeenCalledWith(42, { activo: false });
  });

  it('blocks deletion of client or sede when related requests exist', async () => {
    const { repo, service } = makeDeps({
      tieneSolicitudes: vi.fn(async () => true),
      sedeTieneSolicitudes: vi.fn(async () => true),
    });

    await expect(service.eliminar(7, { actor: adminActor })).rejects.toThrow(ConflictError);
    await expect(service.eliminarSede(7, 10, { actor: adminActor })).rejects.toThrow(ConflictError);
    expect(repo.eliminar).not.toHaveBeenCalled();
    expect(repo.eliminarSede).not.toHaveBeenCalled();
  });
});
