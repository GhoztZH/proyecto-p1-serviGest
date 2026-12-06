import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CatalogosPage } from './CatalogosPage.js';
import { ParametrosPage } from './ParametrosPage.js';

const mocks = vi.hoisted(() => ({
  especialidades: vi.fn(),
  categorias: vi.fn(),
  prioridades: vi.fn(),
  eliminarCategoria: vi.fn(),
  actualizarPrioridad: vi.fn(),
  parametros: vi.fn(),
  actualizarParametro: vi.fn(),
}));

vi.mock('../services/catalogo.service.js', () => ({ catalogoService: mocks }));

const errorApi = (message: string, details?: unknown) => ({ response: { data: { error: { message, details } } } });

describe('A9 · Catálogos y parámetros', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.especialidades.mockResolvedValue([{ id: 1, nombre: 'Redes', descripcion: null, activo: true, total_tecnicos: 2, total_categorias: 1 }]);
    mocks.categorias.mockResolvedValue([
      { id: 5, nombre: 'Conectividad', descripcion: null, especialidad_id: 1, especialidad_nombre: 'Redes', activo: true, total_solicitudes: 12 },
    ]);
    mocks.prioridades.mockResolvedValue([{ id: 3, codigo: 'ALTA', nombre: 'Alta', horas_plazo: 8, orden: 3 }]);
  });

  it('explica por qué no se puede eliminar una categoría en uso', async () => {
    mocks.eliminarCategoria.mockRejectedValue(errorApi('La categoría "Conectividad" tiene 12 solicitudes relacionadas. Desactívela en lugar de eliminarla.'));
    render(<MemoryRouter initialEntries={['/catalogs?vista=categorias']}><CatalogosPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Conectividad' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar categoría' }));
    expect(await screen.findByText('No se puede eliminar la categoría "Conectividad"')).toBeInTheDocument();
    expect(screen.getByText(/tiene 12 solicitudes relacionadas/)).toBeInTheDocument();
  });

  it('actualiza el plazo de una prioridad', async () => {
    mocks.actualizarPrioridad.mockResolvedValue({});
    render(<MemoryRouter initialEntries={['/catalogs?vista=prioridades']}><CatalogosPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Alta' }));
    fireEvent.change(screen.getByLabelText(/Plazo de atención/), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(mocks.actualizarPrioridad).toHaveBeenCalledWith(3, { nombre: 'Alta', horas_plazo: 12 }));
    expect(await screen.findByText('La prioridad Alta ahora tiene un plazo de 12 horas.')).toBeInTheDocument();
  });

  it('muestra el error de validación de un parámetro junto al campo', async () => {
    mocks.parametros.mockResolvedValue([{ clave: 'UMBRAL_POR_VENCER_PCT', valor: '25', descripcion: 'Plazo restante (%)', updated_at: null }]);
    mocks.actualizarParametro.mockRejectedValue(errorApi('Los datos enviados no son válidos', [{ campo: 'valor', mensaje: 'Debe estar entre 1 y 99' }]));
    render(<MemoryRouter><ParametrosPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar UMBRAL_POR_VENCER_PCT' }));
    fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Debe estar entre 1 y 99')).toBeInTheDocument();
    expect(mocks.actualizarParametro).toHaveBeenCalledWith('UMBRAL_POR_VENCER_PCT', '150');
  });
});
