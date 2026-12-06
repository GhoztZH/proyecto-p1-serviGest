import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MiPanelPage } from './MiPanelPage.js';

const mocks = vi.hoisted(() => ({ obtener: vi.fn(), cambiarMiDisponibilidad: vi.fn(), listar: vi.fn(), contar: vi.fn() }));

vi.mock('../services/tecnico.service.js', () => ({
  tecnicoService: { obtener: mocks.obtener, cambiarMiDisponibilidad: mocks.cambiarMiDisponibilidad },
}));
vi.mock('../../requests/services/solicitud.service.js', () => ({
  solicitudService: { listar: mocks.listar, contar: mocks.contar },
}));
vi.mock('../../../shared/context/AuthContext.js', () => ({
  useAuth: () => ({ user: { id: 11, email: 'carlos@example.test', nombre: 'Carlos Vera', rol: 'TECNICO', clienteId: null, tecnicoId: 4 } }),
}));

const ficha = {
  id: 4, usuario_id: 11, nombre: 'Carlos Vera', email: 'carlos@example.test', cedula: '0912345678', telefono: null,
  disponible: true, max_solicitudes_activas: 5, carga_actual: 3, activo: true, especialidades: [],
};

const solicitud = {
  id: 128, codigo: 'SOL-2026-000128', titulo: 'Aire acondicionado sin enfriar', prioridad: 'ALTA',
  estado: 'EN_PROCESO', estado_plazo: 'POR_VENCER', horas_restantes: 2,
};

describe('T1 · Mi panel del técnico', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.obtener.mockResolvedValue(ficha);
    mocks.listar.mockResolvedValue({ data: [solicitud], meta: { page: 1, limit: 5, total: 1, totalPages: 1 } });
    mocks.contar.mockImplementation(async (f: { vencimiento: string }) => (f.vencimiento === 'por_vencer' ? 1 : 0));
  });

  it('muestra saludo, carga, por vencer y las solicitudes más urgentes', async () => {
    render(<MemoryRouter><MiPanelPage /></MemoryRouter>);

    expect(await screen.findByText('Hola, Carlos')).toBeInTheDocument();
    expect(screen.getByText('Tienes 3 solicitudes activas · tu límite es de 5')).toBeInTheDocument();
    expect(screen.getByText('Aire acondicionado sin enfriar')).toBeInTheDocument();
    expect(screen.getByText('Quedan 2 cupos')).toBeInTheDocument();
    expect(mocks.listar).toHaveBeenCalledWith({ estado: 'ASIGNADA,EN_PROCESO,PENDIENTE_INFO', orden: 'vencimiento', limit: 5, page: 1 });
    expect(mocks.contar).toHaveBeenCalledWith({ estado: 'ASIGNADA,EN_PROCESO,PENDIENTE_INFO', vencimiento: 'por_vencer' });
  });

  it('cambia la disponibilidad desde el encabezado', async () => {
    mocks.cambiarMiDisponibilidad.mockResolvedValue({ ...ficha, disponible: false });
    render(<MemoryRouter><MiPanelPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('switch', { name: 'Disponible para asignaciones' }));
    await waitFor(() => expect(mocks.cambiarMiDisponibilidad).toHaveBeenCalledWith(false));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Disponible para asignaciones' })).toHaveAttribute('aria-checked', 'false'));
  });

  it('indica cuando no hay solicitudes activas', async () => {
    mocks.listar.mockResolvedValue({ data: [], meta: { page: 1, limit: 5, total: 0, totalPages: 0 } });
    render(<MemoryRouter><MiPanelPage /></MemoryRouter>);
    expect(await screen.findByText('No tienes solicitudes activas.')).toBeInTheDocument();
  });

  it('muestra el error si la API falla', async () => {
    mocks.obtener.mockRejectedValue(new Error('fallo'));
    render(<MemoryRouter><MiPanelPage /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
