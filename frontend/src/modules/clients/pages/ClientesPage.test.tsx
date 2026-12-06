import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ClientesPage } from './ClientesPage.js';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  crear: vi.fn(),
  role: 'ADMIN' as 'ADMIN' | 'COORDINADOR',
}));

vi.mock('../services/client.service.js', () => ({
  clientService: {
    listar: mocks.listar,
    obtener: mocks.obtener,
    crear: mocks.crear,
  },
}));

vi.mock('../../../shared/context/AuthContext.js', () => ({
  useAuth: () => ({ role: mocks.role }),
}));

const clienteListado = {
  id: 7,
  usuario_id: 42,
  identificacion: '0999999999001',
  razon_social: 'Empresa Demo S.A.',
  email: 'contacto@empresademo.ec',
  telefono: '042000000',
  direccion: 'Av. Principal 100',
  activo: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  cuenta_email: 'cliente@servigest.ec',
  total_sedes: 1,
};

const clienteDetalle = {
  ...clienteListado,
  cuenta_activo: true,
  sedes: [
    {
      id: 10,
      cliente_id: 7,
      nombre: 'Matriz',
      direccion: 'Av. Principal 100',
      activo: true,
      created_at: '2026-01-01T00:00:00Z',
    },
  ],
};

describe('ClientesPage', () => {
  beforeEach(() => {
    mocks.role = 'ADMIN';
    mocks.listar.mockReset();
    mocks.obtener.mockReset();
    mocks.crear.mockReset();
    mocks.listar.mockResolvedValue({
      data: [clienteListado],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mocks.obtener.mockResolvedValue(clienteDetalle);
    mocks.crear.mockResolvedValue(clienteDetalle);
  });

  it('loads clients and allows ADMIN to create a new client with initial sede and account', async () => {
    render(
      <MemoryRouter>
        <ClientesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Empresa Demo S.A.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Nuevo cliente' }));

    fireEvent.change(screen.getByLabelText(/Cédula o RUC/), { target: { value: '0999999999001' } });
    fireEvent.change(screen.getByLabelText(/Razón social/), { target: { value: 'Empresa Nueva S.A.' } });
    fireEvent.change(screen.getByLabelText(/Correo empresarial/), { target: { value: 'ventas@nueva.ec' } });
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Matriz' } });
    fireEvent.change(screen.getByLabelText('Dirección'), { target: { value: 'Av. 9 de Octubre' } });
    fireEvent.change(screen.getByLabelText(/Correo de acceso/), { target: { value: 'acceso@nueva.ec' } });
    fireEvent.change(screen.getByLabelText(/Contraseña inicial/), { target: { value: 'Servigest2026' } });

    fireEvent.click(screen.getByRole('button', { name: 'Crear cliente' }));

    await waitFor(() =>
      expect(mocks.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          identificacion: '0999999999001',
          razon_social: 'Empresa Nueva S.A.',
          email: 'ventas@nueva.ec',
          sedes: [{ nombre: 'Matriz', direccion: 'Av. 9 de Octubre' }],
          cuenta: { email: 'acceso@nueva.ec', password: 'Servigest2026' },
        }),
      ),
    );
  });

  it('shows read-only CO6 view for COORDINADOR without create or edit buttons', async () => {
    mocks.role = 'COORDINADOR';

    render(
      <MemoryRouter>
        <ClientesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Empresa Demo S.A.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Nuevo cliente' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver a Empresa Demo S.A.' }));
    expect(await screen.findByText('Sedes (1)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
  });
});
