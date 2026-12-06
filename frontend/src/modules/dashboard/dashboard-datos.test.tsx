import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ReportesPage } from './pages/ReportesPage.js';
import { textoHoras, textoPorcentaje } from './components/Indicadores.js';
import { rangoUltimosDias, type Indicadores } from './services/dashboard.service.js';
import { tonoCarga } from '../technicians/pages/CargaEquipoPage.js';
import { nombreDeDescarga } from '../audit/services/auditoria.service.js';
import { AuditoriaPage } from '../audit/pages/AuditoriaPage.js';

const mocks = vi.hoisted(() => ({
  indicadores: vi.fn(),
  listarSolicitudes: vi.fn(),
  listarAuditoria: vi.fn(),
  exportar: vi.fn(),
}));

vi.mock('./services/dashboard.service.js', async (original) => ({
  ...(await original<typeof import('./services/dashboard.service.js')>()),
  dashboardService: { indicadores: mocks.indicadores },
}));
vi.mock('../requests/services/solicitud.service.js', () => ({ solicitudService: { listar: mocks.listarSolicitudes } }));
vi.mock('../audit/services/auditoria.service.js', async (original) => ({
  ...(await original<typeof import('../audit/services/auditoria.service.js')>()),
  auditoriaService: { listar: mocks.listarAuditoria, exportar: mocks.exportar },
}));

const indicadores: Indicadores = {
  filtros: { desde: '2026-11-07', hasta: '2026-12-06', categoria_id: null, prioridad_id: null, cliente_id: null, tecnico_id: null },
  resumen: { total: 6, abiertas: 3, resueltas: 1, cerradas: 1, canceladas: 1 },
  porEstado: [{ codigo: 'REGISTRADA', nombre: 'Registrada', total: 2 }],
  porPrioridad: [{ codigo: 'ALTA', nombre: 'Alta', total: 4 }],
  cargaPorTecnico: [{ nombre: 'Carlos Vera', activas: 5, maximo: 5, resueltas: 2 }],
  tiempoResolucion: { global: 5, porPrioridad: [] },
  cumplimiento: { aTiempo: 1, fueraDePlazo: 1, porcentaje: 50 },
  vencimientos: { vencidas: 2, por_vencer: 1, abiertas: 3 },
  evolucion: [{ fecha: '2026-12-06', creadas: 6, resueltas: 2 }],
};

describe('formato de indicadores', () => {
  it('textoPorcentaje: guion sin datos, entero sin decimales y un decimal si hace falta', () => {
    expect(textoPorcentaje(null)).toBe('—');
    expect(textoPorcentaje(0)).toBe('0%');
    expect(textoPorcentaje(50)).toBe('50%');
    expect(textoPorcentaje(66.7)).toBe('66.7%');
  });

  it('textoHoras: horas hasta 48 h y días a partir de ahí', () => {
    expect(textoHoras(null)).toBe('—');
    expect(textoHoras(5)).toBe('5 h');
    expect(textoHoras(12.34)).toBe('12.3 h');
    expect(textoHoras(60)).toBe('2.5 días');
  });

  it('rangoUltimosDias es inclusivo y cruza meses', () => {
    expect(rangoUltimosDias(30, new Date(2026, 11, 6))).toEqual({ desde: '2026-11-07', hasta: '2026-12-06' });
    expect(rangoUltimosDias(1, new Date(2026, 0, 1))).toEqual({ desde: '2026-01-01', hasta: '2026-01-01' });
    expect(rangoUltimosDias(7, new Date(2026, 0, 3))).toEqual({ desde: '2025-12-28', hasta: '2026-01-03' });
  });

  it('tonoCarga: pausa si no está disponible (aunque esté al límite), alerta al límite, normal en otro caso', () => {
    expect(tonoCarga({ disponible: false, carga_actual: 5, max_solicitudes_activas: 5 })).toBe('pausa');
    expect(tonoCarga({ disponible: true, carga_actual: 5, max_solicitudes_activas: 5 })).toBe('alerta');
    expect(tonoCarga({ disponible: true, carga_actual: 4, max_solicitudes_activas: 5 })).toBe('rol');
  });

  it('nombreDeDescarga toma el nombre del servidor o usa el de respaldo', () => {
    expect(nombreDeDescarga('attachment; filename="auditoria-2026-12-06.xlsx"', 'x.xlsx')).toBe('auditoria-2026-12-06.xlsx');
    expect(nombreDeDescarga(undefined, 'x.xlsx')).toBe('x.xlsx');
  });
});

describe('A1 · ReportesPage', () => {
  beforeEach(() => {
    mocks.indicadores.mockReset();
    mocks.listarSolicitudes.mockReset().mockResolvedValue({ data: [], meta: { page: 1, limit: 6, total: 0, totalPages: 1 } });
  });

  it('pide los últimos 30 días y pinta las cifras del contrato', async () => {
    mocks.indicadores.mockResolvedValue(indicadores);
    render(<MemoryRouter><ReportesPage /></MemoryRouter>);
    expect(await screen.findByText('Cumplimiento de plazos')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('5 h')).toBeInTheDocument();
    expect(screen.getByText('3 abiertas · 1 canceladas')).toBeInTheDocument();
    expect(screen.getByText('1 por vencer')).toBeInTheDocument(); // detalle de la tarjeta de vencidas
    expect(screen.getByText('5/5')).toBeInTheDocument(); // carga al límite
    const filtro = mocks.indicadores.mock.calls[0]![0] as { desde: string; hasta: string };
    expect(filtro.desde <= filtro.hasta).toBe(true);
  });

  it('al cambiar el período vuelve a pedir los datos con otro rango', async () => {
    mocks.indicadores.mockResolvedValue(indicadores);
    render(<MemoryRouter><ReportesPage /></MemoryRouter>);
    await screen.findByText('Cumplimiento de plazos');
    fireEvent.change(screen.getByLabelText('Período del reporte'), { target: { value: '7' } });
    await waitFor(() => expect(mocks.indicadores).toHaveBeenCalledTimes(2));
    const [a, b] = mocks.indicadores.mock.calls.map((c) => (c[0] as { desde: string }).desde);
    expect((b ?? "") > (a ?? "")).toBe(true);
  });

  it('sin resueltas muestra guion y el texto de "sin datos" en el cumplimiento', async () => {
    mocks.indicadores.mockResolvedValue({ ...indicadores, cumplimiento: { aTiempo: 0, fueraDePlazo: 0, porcentaje: null }, tiempoResolucion: { global: null, porPrioridad: [] } });
    render(<MemoryRouter><ReportesPage /></MemoryRouter>);
    expect(await screen.findByText('Sin solicitudes resueltas')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('muestra el error de la API sin romper la pantalla', async () => {
    mocks.indicadores.mockRejectedValue({ response: { data: { error: { message: 'El período no puede superar 366 días' } } } });
    render(<MemoryRouter><ReportesPage /></MemoryRouter>);
    expect(await screen.findByText('El período no puede superar 366 días')).toBeInTheDocument();
  });
});

describe('Auditoría: filtros y exportación', () => {
  const pagina = {
    data: [
      { id: 1, usuario_id: 1, usuario_nombre: 'Administrador', usuario_email: 'a@odin.ec', entidad: 'sesion', entidad_id: '1', accion: 'LOGIN_FALLIDO', datos_antes: null, datos_despues: { email: 'x@y.ec' }, ip: '::1', fecha: '2026-12-06T10:00:00Z' },
    ],
    meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
  };

  beforeEach(() => {
    mocks.listarAuditoria.mockReset().mockResolvedValue(pagina);
    mocks.exportar.mockReset().mockResolvedValue({ truncada: false, filas: 1 });
  });

  it('lista los registros y reenvía los filtros al servicio', async () => {
    render(<MemoryRouter><AuditoriaPage /></MemoryRouter>);
    expect(await screen.findByText('LOGIN_FALLIDO')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar por entidad'), { target: { value: 'sesion' } });
    await waitFor(() => expect(mocks.listarAuditoria).toHaveBeenLastCalledWith({ page: 1, limit: 15, entidad: 'sesion', accion: '', desde: '', hasta: '' }));
  });

  it('exporta con los mismos filtros activos (sin paginación) e informa el resultado', async () => {
    render(<MemoryRouter><AuditoriaPage /></MemoryRouter>);
    await screen.findByText('LOGIN_FALLIDO');
    fireEvent.change(screen.getByLabelText('Filtrar por acción'), { target: { value: 'LOGIN_FALLIDO' } });
    await waitFor(() => expect(mocks.listarAuditoria).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: /Exportar a Excel/ }));
    await waitFor(() => expect(mocks.exportar).toHaveBeenCalledWith({ entidad: '', accion: 'LOGIN_FALLIDO', desde: '', hasta: '' }));
    expect(await screen.findByText('Se exportaron 1 registros.')).toBeInTheDocument();
  });

  it('avisa cuando la exportación fue recortada por el límite', async () => {
    mocks.exportar.mockResolvedValue({ truncada: true, filas: 10000 });
    render(<MemoryRouter><AuditoriaPage /></MemoryRouter>);
    await screen.findByText('LOGIN_FALLIDO');
    fireEvent.click(screen.getByRole('button', { name: /Exportar a Excel/ }));
    expect(await screen.findByText(/10000 filas más recientes/)).toBeInTheDocument();
  });

  it('con el rango de fechas invertido no consulta ni deja exportar', async () => {
    render(<MemoryRouter><AuditoriaPage /></MemoryRouter>);
    await screen.findByText('LOGIN_FALLIDO');
    const antes = mocks.listarAuditoria.mock.calls.length;
    const [desde, hasta] = Array.from(document.querySelectorAll('input[type="date"]'));
    fireEvent.change(hasta!, { target: { value: '2026-12-01' } });
    await waitFor(() => expect(mocks.listarAuditoria.mock.calls.length).toBe(antes + 1));
    fireEvent.change(desde!, { target: { value: '2026-12-05' } });
    expect(await screen.findByText('La fecha inicial no puede ser posterior a la final.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar a Excel/ })).toBeDisabled();
  });

  it('un error al exportar se muestra al usuario', async () => {
    mocks.exportar.mockRejectedValue({ response: { data: { error: { message: 'No tiene permisos' } } } });
    render(<MemoryRouter><AuditoriaPage /></MemoryRouter>);
    await screen.findByText('LOGIN_FALLIDO');
    fireEvent.click(screen.getByRole('button', { name: /Exportar a Excel/ }));
    expect(await screen.findByText('No tiene permisos')).toBeInTheDocument();
  });
});
