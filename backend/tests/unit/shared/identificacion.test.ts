import { describe, expect, it } from 'vitest';
import { cedulaValida, identificacionValida, rucValido } from '../../../src/shared/domain/identificacion.js';

describe('identificación ecuatoriana', () => {
  it('validates the cedula check digit and province', () => {
    expect(cedulaValida('1710034065')).toBe(true);
    expect(cedulaValida('1710034066')).toBe(false);
    expect(cedulaValida('9910034065')).toBe(false);
    expect(cedulaValida('171003406')).toBe(false);
  });

  it('validates RUC for natural persons and companies', () => {
    expect(rucValido('1710034065001')).toBe(true);
    expect(rucValido('1710034066001')).toBe(false);
    expect(rucValido('0999999999001')).toBe(true);
    expect(rucValido('1710034065002')).toBe(false);
  });

  it('accepts a cedula or a RUC by length', () => {
    expect(identificacionValida('1710034065')).toBe(true);
    expect(identificacionValida('1710034065001')).toBe(true);
    expect(identificacionValida('12345')).toBe(false);
  });
});
