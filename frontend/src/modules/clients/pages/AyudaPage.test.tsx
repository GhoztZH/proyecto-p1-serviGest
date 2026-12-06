import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AyudaPage } from './AyudaPage.js';

describe('AyudaPage', () => {
  it('filters FAQs by keyword and toggles accordion answers', () => {
    render(
      <MemoryRouter>
        <AyudaPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Ayuda' })).toBeInTheDocument();
    expect(screen.getByText(/Depende de la prioridad asignada/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar en preguntas frecuentes'), { target: { value: 'adjuntos' } });

    expect(screen.getByText('¿Qué archivos puedo adjuntar?')).toBeInTheDocument();
    expect(screen.queryByText('¿Cuánto tarda la atención de mi solicitud?')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /¿Qué archivos puedo adjuntar\?/ }));
    expect(screen.getByText(/hasta 5 archivos por carga/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Escribir a soporte/i })).toHaveAttribute(
      'href',
      expect.stringContaining('mailto:soporte@servigest.ec'),
    );
  });
});
