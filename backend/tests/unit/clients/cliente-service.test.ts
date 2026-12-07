import { describe, expect, it, vi } from 'vitest';
import type { AuditLogger, CuentasUsuario } from '../../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../../src/shared/application/unit-of-work.js';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../src/shared/domain/errors.js';
import { ClienteService } from '../../../src/modules/clients/application/cliente.service.js';
import type { Cliente, ClienteRepository, Sede } from '../../../src/modules/clients/domain/cliente.types.js';

const admin: AuthUser = { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null };
const clienteUser: AuthUser = { id: 30, email: 'cli@example.test', nombre: 'Cliente', rol: 'CLIENTE', clienteId: 7, tecnicoId: null };

const base: Cliente = {
  id: 7,
  usuario_id: 30,
  identificacion: '0999999999001',
  razon_social: 'Empresa Demo S.A.',
  email: 'contacto@demo.test',
  telefono: null,
  direccion: null,
  activo: true,
  cuenta_email: 'cli@example.test',
  total_sedes: 1,
  total_solicitudes: 0,
  created_at: new Date(),
  updated_at: new Date(),
};

function makeService(overrides: Partial<ClienteRepository> = {}) {
  const clientes = new Map<number, Cliente>([[7, { ...base }]]);
  const sedes: Sede[] = [{ id: 3, cliente_id: 7, nombre: 'Matriz', direccion: 'Av. Principal', activo: true, created_at: new Date() }];
  let siguiente = 20;
  const repo: ClienteRepository = {
    listar: vi.fn(async () => ({ filas: [...clientes.values()], total: clientes.size })),
    buscarPorId: vi.fn(async (id) => (clientes.has(id) ? { ...clientes.get(id)! } : undefined)),
    existeIdentificacion: vi.fn(async (ident, excepto) => [...clientes.values()].some((c) => c.identificacion === ident && c.id !== excepto)),
    crear: vi.fn(async (d) => {
      const id = siguiente++;
      clientes.set(id, { ...base, ...d, id, usuario_id: null, cuenta_email: null, total_sedes: 0 });
      return id;
    }),
    actualizar: vi.fn(async (id, c) => {
      clientes.set(id, { ...clientes.get(id)!, ...(c as Partial<Cliente>) });
    }),
    vincularCuenta: vi.fn(async (id, usuarioId) => {
      clientes.set(id, { ...clientes.get(id)!, usuario_id: usuarioId });
    }),
    tieneSolicitudes: vi.fn(async () => false),
    eliminar: vi.fn(async () => {}),
    listarSedes: vi.fn(async (clienteId) => sedes.filter((s) => s.cliente_id === clienteId)),
    buscarSede: vi.fn(async (clienteId, sedeId) => sedes.find((s) => s.cliente_id === clienteId && s.id === sedeId)),
    crearSede: vi.fn(async (clienteId, d) => {
      const id = siguiente++;
      sedes.push({ id, cliente_id: clienteId, ...d, activo: true, created_at: new Date() });
      return id;
    }),
    actualizarSede: vi.fn(async () => {}),
    sedeTieneSolicitudes: vi.fn(async () => true),
    eliminarSede: vi.fn(async () => {}),
    ...overrides,
  };
  const cuentas: CuentasUsuario = { crear: vi.fn(async () => 55), actualizar: vi.fn(async () => {}), eliminarODesactivar: vi.fn(async () => {}), tieneActividad: vi.fn(async () => false) };
  const audit: AuditLogger = { registrar: vi.fn(async () => {}) };
  const uow: UnitOfWork = { run: vi.fn(async (work) => work()), afterCommit: vi.fn() };
  return { service: new ClienteService(repo, audit, uow, cuentas), repo, cuentas, audit, uow };
}

describe('cliente service', () => {
  it('creates the client with its sedes and an optional access account', async () => {
    const { service, repo, cuentas } = makeService();
    const creado = await service.crear(
      {
        identificacion: '1710034065001',
        razon_social: 'Comercial Andes',
        email: 'ventas@andes.test',
        sedes: [{ nombre: 'Norte', direccion: 'Calle 1 y 2' }],
        cuenta: { email: 'acceso@andes.test', password: 'Segura2026' },
      },
      { actor: admin },
    );
    expect(repo.crearSede).toHaveBeenCalledWith(20, { nombre: 'Norte', direccion: 'Calle 1 y 2' });
    expect(cuentas.crear).toHaveBeenCalledWith({ email: 'acceso@andes.test', password: 'Segura2026', nombre: 'Comercial Andes', rol: 'CLIENTE' });
    expect(repo.vincularCuenta).toHaveBeenCalledWith(20, 55);
    expect(creado.sedes).toHaveLength(1);
  });

  it('rejects invalid or repeated identifications and an account without password', async () => {
    const { service } = makeService();
    const datos = { razon_social: 'X S.A.', email: 'x@x.test' };
    await expect(service.crear({ ...datos, identificacion: '1710034066' }, { actor: admin })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.crear({ ...datos, identificacion: base.identificacion }, { actor: admin })).rejects.toBeInstanceOf(ConflictError);
    await expect(
      service.crear({ ...datos, identificacion: '1710034065', cuenta: { email: 'a@x.test' } }, { actor: admin }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('lets a client read only its own record', async () => {
    const { service } = makeService();
    await expect(service.obtener(7, clienteUser)).resolves.toMatchObject({ id: 7, sedes: [{ nombre: 'Matriz' }] });
    await expect(service.obtener(8, clienteUser)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('deactivating the client also deactivates its access account', async () => {
    const { service, cuentas } = makeService();
    await service.actualizar(7, { activo: false }, { actor: admin });
    expect(cuentas.actualizar).toHaveBeenCalledWith(30, { email: undefined, activo: false, nombre: undefined });
  });

  it('refuses to delete a client or a sede with requests', async () => {
    const { service } = makeService({ tieneSolicitudes: vi.fn(async () => true) });
    await expect(service.eliminar(7, { actor: admin })).rejects.toBeInstanceOf(ConflictError);
    await expect(service.eliminarSede(7, 3, { actor: admin })).rejects.toBeInstanceOf(ConflictError);
  });
});
