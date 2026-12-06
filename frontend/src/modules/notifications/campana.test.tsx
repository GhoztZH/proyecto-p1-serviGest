import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Campana, EN_PANEL } from './components/Campana.js';
import { haceCuanto } from './utils.js';

const mocks = vi.hoisted(() => ({ listar: vi.fn(), marcarLeida: vi.fn(), marcarTodas: vi.fn(), contar: vi.fn() }));
vi.mock('./services/notificacion.service.js', () => ({
  notificacionService: { listar: mocks.listar, marcarLeida: mocks.marcarLeida, marcarTodas: mocks.marcarTodas },
  contarNoLeidas: mocks.contar,
}));

const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const avisos = [
  { id: 1, tipo: 'REGISTRO', titulo: 'Nueva solicitud', mensaje: 'Ana registró SOL-2026-000142: Impresora', solicitud_id: 142, solicitud_codigo: 'SOL-2026-000142', leida: false, created_at: hace(10) },
  { id: 2, tipo: 'CAMBIO_ESTADO', titulo: 'Solicitud resuelta', mensaje: 'SOL-2026-000117 pasó a «Resuelta» por Carlos', solicitud_id: 117, solicitud_codigo: 'SOL-2026-000117', leida: true, created_at: hace(120) },
];

function Ruta() {
  const l = useLocation();
  return <div data-testid="ruta">{l.pathname}</div>;
}
const montar = () =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Campana />
      <Ruta />
    </MemoryRouter>,
  );
const campana = () => screen.getByRole('button', { name: /^Notificaciones/ });

beforeEach(() => {
  mocks.listar.mockReset().mockResolvedValue({ data: avisos, meta: { page: 1, limit: EN_PANEL, total: 2, totalPages: 1 }, noLeidas: 1 });
  mocks.marcarLeida.mockReset().mockResolvedValue(undefined);
  mocks.marcarTodas.mockReset().mockResolvedValue(undefined);
  mocks.contar.mockReset().mockResolvedValue(1);
});

describe('haceCuanto', () => {
  const ahora = new Date('2026-12-06T12:00:00Z');
  it('minutos, horas, días y fecha a partir de 30 días', () => {
    expect(haceCuanto('2026-12-06T11:59:30Z', ahora)).toBe('Hace un momento');
    expect(haceCuanto('2026-12-06T11:50:00Z', ahora)).toBe('Hace 10 min');
    expect(haceCuanto('2026-12-06T11:00:00Z', ahora)).toBe('Hace 1 h');
    expect(haceCuanto('2026-12-05T12:00:00Z', ahora)).toBe('Hace 1 día');
    expect(haceCuanto('2026-12-01T12:00:00Z', ahora)).toBe('Hace 5 días');
    expect(haceCuanto('2026-10-01T12:00:00Z', ahora)).toMatch(/2026/);
  });

  it('una fecha futura (reloj desfasado) no da tiempos negativos', () => {
    expect(haceCuanto('2026-12-06T12:05:00Z', ahora)).toBe('Hace un momento');
  });
});

describe('Campana · panel flotante', () => {
  it('muestra el contador y abre el panel con los avisos más recientes', async () => {
    montar();
    await waitFor(() => expect(campana()).toHaveAccessibleName('Notificaciones: 1 sin leer'));
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(campana());
    expect(campana()).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Nueva solicitud: SOL-2026-000142')).toBeInTheDocument();
    expect(mocks.listar).toHaveBeenCalledWith(1, false, EN_PANEL);
    expect(screen.getByText('Hace 10 min')).toBeInTheDocument();
    expect(screen.getByText('Hace 2 h')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Notificaciones recientes' })).toBeInTheDocument();
  });

  it('el texto corto es título: código y el mensaje completo queda como ayuda', async () => {
    montar();
    fireEvent.click(campana());
    const fila = (await screen.findByText('Nueva solicitud: SOL-2026-000142')).closest('button')!;
    expect(fila).toHaveAttribute('title', 'Ana registró SOL-2026-000142: Impresora');
  });

  it('el punto distingue sin leer y leída', async () => {
    montar();
    fireEvent.click(campana());
    await screen.findByText('Nueva solicitud: SOL-2026-000142');
    const puntos = Array.from(document.querySelectorAll('.fila-notificacion__punto')) as HTMLImageElement[];
    expect(puntos).toHaveLength(2);
    expect(puntos[0]!.getAttribute('src')).not.toBe(puntos[1]!.getAttribute('src'));
    expect(screen.getByText('(sin leer)')).toBeInTheDocument();
  });

  it('elegir un aviso no leído lo marca, cierra el panel y abre la solicitud', async () => {
    montar();
    fireEvent.click(campana());
    fireEvent.click(await screen.findByText('Nueva solicitud: SOL-2026-000142'));
    await waitFor(() => expect(screen.getByTestId('ruta')).toHaveTextContent('/requests/142'));
    expect(mocks.marcarLeida).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('elegir uno ya leído no lo vuelve a marcar', async () => {
    montar();
    fireEvent.click(campana());
    fireEvent.click(await screen.findByText('Solicitud resuelta: SOL-2026-000117'));
    await waitFor(() => expect(screen.getByTestId('ruta')).toHaveTextContent('/requests/117'));
    expect(mocks.marcarLeida).not.toHaveBeenCalled();
  });

  it('"Marcar todas como leídas" llama a la API y recarga lista y contador', async () => {
    montar();
    fireEvent.click(campana());
    await screen.findByText('Nueva solicitud: SOL-2026-000142');
    mocks.contar.mockResolvedValue(0);
    fireEvent.click(screen.getByRole('button', { name: 'Marcar todas como leídas' }));
    await waitFor(() => expect(mocks.marcarTodas).toHaveBeenCalledOnce());
    await waitFor(() => expect(campana()).toHaveAccessibleName('Notificaciones'));
    expect(mocks.listar).toHaveBeenCalledTimes(2);
  });

  it('"Ver todas las notificaciones" lleva a la pantalla completa', async () => {
    montar();
    fireEvent.click(campana());
    fireEvent.click(await screen.findByRole('button', { name: 'Ver todas las notificaciones' }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/notifications');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('se cierra con Escape (devolviendo el foco) y al pulsar fuera', async () => {
    montar();
    fireEvent.click(campana());
    await screen.findByRole('dialog');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(campana()).toHaveFocus();

    fireEvent.click(campana());
    await screen.findByRole('dialog');
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sin avisos lo indica; si la API falla lo dice sin romper la barra', async () => {
    mocks.listar.mockResolvedValueOnce({ data: [], meta: { page: 1, limit: 5, total: 0, totalPages: 1 }, noLeidas: 0 });
    montar();
    fireEvent.click(campana());
    expect(await screen.findByText('No tienes notificaciones.')).toBeInTheDocument();

    fireEvent.click(campana());
    mocks.listar.mockRejectedValueOnce(new Error('500'));
    fireEvent.click(campana());
    expect(await screen.findByText('No se pudieron cargar los avisos.')).toBeInTheDocument();
  });
});
