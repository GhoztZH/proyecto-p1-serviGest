import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { cargaGlobal } from '../api/cargaGlobal.js';
import { BarraCarga, MINIMO_MS, RETARDO_MS } from './layout/BarraCarga.js';
import { Button } from './atoms/Button.js';
import { FilasSkeleton, RegionCargando, Skeleton, SkeletonDetalle, SkeletonKpis, SkeletonLista, SkeletonPagina, SkeletonTabla } from './atoms/Skeleton.js';
import { CargandoEnLinea, Spinner } from './atoms/Spinner.js';

describe('Skeleton', () => {
  it('las formas son decorativas (aria-hidden) y aceptan medidas numéricas o con unidad', () => {
    const { container } = render(<Skeleton ancho={120} alto="2rem" radio={999} />);
    const el = container.querySelector('.skeleton') as HTMLElement;
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.style.width).toBe('120px');
    expect(el.style.height).toBe('2rem');
    expect(el.style.borderRadius).toBe('999px');
  });

  it('RegionCargando marca aria-busy y anuncia "Cargando…" una sola vez para lectores de pantalla', () => {
    render(
      <RegionCargando texto="Cargando reportes…">
        <SkeletonKpis />
        <SkeletonLista />
      </RegionCargando>,
    );
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando reportes…');
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it('FilasSkeleton respeta el número de filas y columnas (la tabla real no se mueve) y anuncia el estado una vez', () => {
    const { container } = render(
      <table>
        <tbody>
          <FilasSkeleton filas={4} columnas={3} texto="Cargando técnicos…" />
        </tbody>
      </table>,
    );
    expect(container.querySelectorAll('tr')).toHaveLength(4);
    expect(container.querySelectorAll('tr:first-child td')).toHaveLength(3);
    expect(container.querySelectorAll('.skeleton')).toHaveLength(12);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando técnicos…');
  });

  it('SkeletonKpis dibuja la cantidad pedida de tarjetas', () => {
    const { container } = render(<SkeletonKpis cantidad={3} />);
    expect(container.querySelectorAll('.skeleton-kpi')).toHaveLength(3);
  });

  it('SkeletonLista, SkeletonTabla, SkeletonPagina y SkeletonDetalle se componen sin romperse y con un solo anuncio cada uno', () => {
    for (const ui of [<SkeletonTabla key="t" />, <SkeletonPagina key="p" kpis={2} />, <SkeletonDetalle key="d" />]) {
      const { unmount } = render(ui);
      expect(screen.getAllByRole('status')).toHaveLength(1);
      unmount();
    }
  });
});

describe('Spinner y botón con carga', () => {
  it('el spinner se anuncia con su etiqueta', () => {
    render(<Spinner etiqueta="Guardando" />);
    expect(screen.getByRole('status', { name: 'Guardando' })).toBeInTheDocument();
  });

  it('CargandoEnLinea muestra el texto y un spinner accesible', () => {
    render(<CargandoEnLinea texto="Buscando…" />);
    expect(screen.getByText('Buscando…')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Buscando…' })).toBeInTheDocument();
  });

  it('Button con cargando: se deshabilita, queda marcado como ocupado y muestra el spinner', () => {
    render(<Button cargando>Guardar</Button>);
    const b = screen.getByRole('button', { name: /Guardar/ });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
    expect(b.querySelector('.spinner')).toBeInTheDocument();
  });

  it('Button sin cargando no cambia: sin spinner ni aria-busy, y respeta disabled', () => {
    render(<Button disabled>Guardar</Button>);
    const b = screen.getByRole('button', { name: 'Guardar' });
    expect(b).toBeDisabled();
    expect(b).not.toHaveAttribute('aria-busy');
    expect(b.querySelector('.spinner')).not.toBeInTheDocument();
  });
});

describe('BarraCarga (progreso global)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    cargaGlobal.reiniciar();
  });
  afterEach(() => {
    cargaGlobal.reiniciar();
    vi.useRealTimers();
  });
  const barra = () => screen.queryByRole('progressbar', { name: 'Cargando datos' });

  it('una petición rápida (menos del retardo) NO muestra la barra: sin parpadeo', () => {
    render(<BarraCarga />);
    act(() => cargaGlobal.iniciar());
    act(() => void vi.advanceTimersByTime(RETARDO_MS - 50));
    act(() => cargaGlobal.terminar());
    act(() => void vi.advanceTimersByTime(1000));
    expect(barra()).not.toBeInTheDocument();
  });

  it('una petición lenta muestra la barra pasado el retardo y la oculta al terminar', () => {
    render(<BarraCarga />);
    act(() => cargaGlobal.iniciar());
    expect(barra()).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(RETARDO_MS + 10));
    expect(barra()).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(MINIMO_MS + 10));
    act(() => cargaGlobal.terminar());
    act(() => void vi.advanceTimersByTime(10));
    expect(barra()).not.toBeInTheDocument();
  });

  it('una vez visible permanece un mínimo para no destellar aunque la respuesta llegue enseguida', () => {
    render(<BarraCarga />);
    act(() => cargaGlobal.iniciar());
    act(() => void vi.advanceTimersByTime(RETARDO_MS + 10));
    expect(barra()).toBeInTheDocument();
    act(() => cargaGlobal.terminar());
    act(() => void vi.advanceTimersByTime(MINIMO_MS - 100));
    expect(barra()).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(200));
    expect(barra()).not.toBeInTheDocument();
  });

  it('con varias peticiones a la vez sigue visible hasta que termina la última', () => {
    render(<BarraCarga />);
    act(() => { cargaGlobal.iniciar(); cargaGlobal.iniciar(); });
    act(() => void vi.advanceTimersByTime(RETARDO_MS + MINIMO_MS + 10));
    act(() => cargaGlobal.terminar());
    act(() => void vi.advanceTimersByTime(MINIMO_MS + 10));
    expect(barra()).toBeInTheDocument();
    act(() => cargaGlobal.terminar());
    act(() => void vi.advanceTimersByTime(10));
    expect(barra()).not.toBeInTheDocument();
  });
});

describe('contador global', () => {
  it('nunca baja de cero aunque se llame de más a terminar()', () => {
    cargaGlobal.reiniciar();
    cargaGlobal.terminar();
    expect(cargaGlobal.hayActividad()).toBe(false);
    cargaGlobal.iniciar();
    expect(cargaGlobal.hayActividad()).toBe(true);
    cargaGlobal.terminar();
    expect(cargaGlobal.hayActividad()).toBe(false);
  });
});
