import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { UsuariosPage } from './UsuariosPage.js';

const mocks = vi.hoisted(() => ({ listar: vi.fn(), crear: vi.fn() }));

vi.mock('../services/user.service.js', () => ({
  userService: {
    listar: mocks.listar,
    crear: mocks.crear,
  },
}));

const admin = {
  id: 17,
  email: 'admin@example.test',
  nombre: 'Admin de prueba',
  rol: 'ADMIN' as const,
  activo: true,
  ultimo_acceso: null,
  created_at: '2025-01-01T00:00:00Z',
};

describe('user management page', () => {
  beforeEach(() => {
    mocks.listar.mockReset();
    mocks.crear.mockReset();
    mocks.listar.mockResolvedValue({ data: [admin], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } });
  });

  it('loads accounts and submits a new internal user through the service', async () => {
    render(
      <MemoryRouter>
        <UsuariosPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('admin@example.test')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Nuevo colaborador' }));

    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Coordinador' } });
    fireEvent.change(screen.getByLabelText(/Correo de acceso/), { target: { value: 'coord@example.test' } });
    fireEvent.change(screen.getByLabelText(/Contraseña inicial/), { target: { value: 'StrongPass9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear colaborador' }));

    await waitFor(() =>
      expect(mocks.crear).toHaveBeenCalledWith({
        nombre: 'Coordinador',
        email: 'coord@example.test',
        password: 'StrongPass9',
        rol: 'COORDINADOR',
      }),
    );
    await waitFor(() => expect(mocks.listar).toHaveBeenCalledTimes(2));
  });

  it('se presenta como "Colaboradores" (personal de ODÍN) y no ofrece ni pestaña ni filtro de clientes', async () => {
    render(
      <MemoryRouter>
        <UsuariosPage />
      </MemoryRouter>,
    );
    await screen.findByText('admin@example.test');

    expect(screen.getByRole('heading', { level: 1, name: 'Colaboradores' })).toBeInTheDocument();
    expect(screen.getByText('Personal de ODÍN: administradores, coordinadores y técnicos')).toBeInTheDocument();
    // Pestañas: solo colaboradores y fichas técnicas; los clientes tienen su propio módulo.
    expect(screen.queryByRole('tab', { name: 'Clientes' })).not.toBeInTheDocument();
    expect(screen.queryByText('Clientes')).not.toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Colaboradores (1)', 'Fichas técnicas']);
    expect(screen.getByRole('tab', { name: 'Fichas técnicas' })).toHaveAttribute('href', '/technicians');
    // Filtro de rol: solo personal.
    const filtro = screen.getByLabelText('Filtrar por rol') as HTMLSelectElement;
    expect(Array.from(filtro.options).map((o) => o.textContent)).toEqual(['Rol: Todos', 'Administrador', 'Coordinador', 'Técnico']);
  });
});
