import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ConfiguracionPage } from './ConfiguracionPage.js';

const mocks = vi.hoisted(() => ({ listarSedes: vi.fn() }));

vi.mock('../../clients/services/cliente.service.js', () => ({
  clienteService: {
    listarSedes: mocks.listarSedes,
  },
}));

vi.mock('../../../shared/context/AuthContext.js', () => ({
  useAuth: () => ({
    role: 'CLIENTE',
    user: { id: 42, email: 'cliente@servigest.ec', nombre: 'Cliente', rol: 'CLIENTE', clienteId: 7, tecnicoId: null },
  }),
}));

describe('ConfiguracionPage', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    mocks.listarSedes.mockReset();
    mocks.listarSedes.mockResolvedValue([
      { id: 10, cliente_id: 7, nombre: 'Matriz', direccion: 'Av. Principal 100', activo: true, created_at: '2026-01-01' },
      { id: 11, cliente_id: 7, nombre: 'Norte', direccion: 'Av. Orellana', activo: true, created_at: '2026-01-01' },
    ]);
  });

  it('loads client sedes, persists theme and default sede on save', async () => {
    render(
      <MemoryRouter>
        <ConfiguracionPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('option', { name: 'Norte' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Oscuro/ }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    fireEvent.change(screen.getByLabelText('Sede predeterminada'), { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(screen.getByText('Tus preferencias se guardaron en este equipo.')).toBeInTheDocument());
    expect(localStorage.getItem('tema')).toBe('dark');
    expect(JSON.parse(localStorage.getItem('servigest.preferencias.42') ?? '{}').sedePredeterminada).toBe('11');
  });
});
