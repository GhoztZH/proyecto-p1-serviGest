import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ClientesPage } from './ClientesPage.js';
import { NuevoClientePage } from './NuevoClientePage.js';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  crear: vi.fn(),
  crearSede: vi.fn(),
  navegar: vi.fn(),
  rol: { valor: 'ADMIN' as 'ADMIN' | 'COORDINADOR' },
}));

vi.mock('../services/cliente.service.js', () => ({
  clienteService: { listar: mocks.listar, obtener: mocks.obtener, crear: mocks.crear, crearSede: mocks.crearSede, actualizar: vi.fn() },
}));
vi.mock('../../../shared/context/AuthContext.js', () => ({
  useAuth: () => ({ user: { id: 1, email: 'a@x.test', nombre: 'Ana', rol: mocks.rol.valor, clienteId: null, tecnicoId: null } }),
}));
vi.mock('react-router-dom', async (original) => ({
  ...(await original<typeof import('react-router-dom')>()),
  useNavigate: () => mocks.navegar,
}));

const demo = {
  id: 1, usuario_id: 4, identificacion: '0999999999001', razon_social: 'Empresa Demo S.A.', email: 'contacto@demo.ec',
  telefono: '042000000', direccion: null, activo: true, cuenta_email: 'cliente@servigest.ec', total_sedes: 1, total_solicitudes: 3,
};
const sedes = [{ id: 1, cliente_id: 1, nombre: 'Matriz', direccion: 'Av. Principal 100', activo: true }];

describe('A7 / CO6 · Clientes y sedes', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => typeof m === 'function' && m.mockReset());
    mocks.listar.mockResolvedValue({ data: [demo], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    mocks.obtener.mockResolvedValue({ ...demo, sedes });
  });

  it('el ADMIN ve el detalle con sus sedes y agrega una sede', async () => {
    mocks.rol.valor = 'ADMIN';
    mocks.crearSede.mockResolvedValue({ id: 2 });
    render(<MemoryRouter><ClientesPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Empresa Demo S.A.' }));
    expect(await screen.findByText('Av. Principal 100')).toBeInTheDocument();
    expect(screen.getByText('cliente@servigest.ec')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Agregar sede' }));
    fireEvent.change(screen.getByLabelText(/Nombre de la sede/), { target: { value: 'Norte' } });
    fireEvent.change(screen.getByLabelText(/Dirección/), { target: { value: 'Av. Francisco de Orellana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar sede' }));
    await waitFor(() => expect(mocks.crearSede).toHaveBeenCalledWith(1, { nombre: 'Norte', direccion: 'Av. Francisco de Orellana' }));
  });

  it('el COORDINADOR consulta sin acciones de edición', async () => {
    mocks.rol.valor = 'COORDINADOR';
    render(<MemoryRouter><ClientesPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver Empresa Demo S.A.' }));
    expect(await screen.findByText('Av. Principal 100')).toBeInTheDocument();
    expect(screen.queryByText('+ Nuevo cliente')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Agregar sede' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar cliente' })).not.toBeInTheDocument();
  });

  it('A8 registra el cliente con su sede cuando la lista de control está completa', async () => {
    mocks.crear.mockResolvedValue({ ...demo, id: 7, sedes: [] });
    render(<MemoryRouter><NuevoClientePage /></MemoryRouter>);

    const guardar = screen.getByRole('button', { name: 'Guardar cliente' });
    expect(guardar).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Nombre o razón social/), { target: { value: 'Comercial Andes' } });
    fireEvent.change(screen.getByLabelText(/Identificación/), { target: { value: '1710034065001' } });
    fireEvent.change(screen.getByLabelText(/Correo de contacto/), { target: { value: 'ventas@andes.ec' } });
    fireEvent.change(screen.getByLabelText(/^Dirección/), { target: { value: 'Av. 9 de Octubre 100' } });
    expect(guardar).toBeEnabled();
    fireEvent.click(guardar);

    await waitFor(() =>
      expect(mocks.crear).toHaveBeenCalledWith({
        identificacion: '1710034065001',
        razon_social: 'Comercial Andes',
        email: 'ventas@andes.ec',
        telefono: undefined,
        sedes: [{ nombre: 'Matriz', direccion: 'Av. 9 de Octubre 100' }],
        cuenta: undefined,
      }),
    );
    expect(mocks.navegar).toHaveBeenCalledWith('/clients', { replace: true });
  });
});
