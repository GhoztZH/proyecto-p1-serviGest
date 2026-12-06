import { describe, expect, it } from 'vitest';
import { esIdentificacionValida } from '../../../src/modules/clients/domain/identificacion.js';

describe('esIdentificacionValida', () => {
  it('accepts valid Ecuadorian cedula and RUC values', () => {
    expect(esIdentificacionValida('0926687856')).toBe(true); // Cédula Guayas válida
    expect(esIdentificacionValida('0926687856001')).toBe(true); // RUC persona natural
    expect(esIdentificacionValida('0999999999001')).toBe(true); // RUC sociedad privada (seed)
    expect(esIdentificacionValida('1760001550001')).toBe(true); // RUC entidad pública (3er dígito 6)
  });

  it('rejects invalid check digits, provinces, lengths, or non-001 RUCs', () => {
    expect(esIdentificacionValida('0926687857')).toBe(false); // dígito verificador incorrecto
    expect(esIdentificacionValida('9926687856')).toBe(false); // provincia inválida
    expect(esIdentificacionValida('0999999999002')).toBe(false); // RUC no termina en 001
    expect(esIdentificacionValida('0999999998001')).toBe(false); // RUC privado verificador incorrecto
    expect(esIdentificacionValida('12345')).toBe(false); // longitud inválida
  });
});
