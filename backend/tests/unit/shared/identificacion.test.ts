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

  it('checks the modulo 11 digit of public and private companies', () => {
    expect(rucValido('1760001550001')).toBe(true); // sociedad pública (tercer dígito 6)
    expect(rucValido('1760001560001')).toBe(false); // verificador público incorrecto
    expect(rucValido('0999999998001')).toBe(false); // verificador privado incorrecto
    expect(rucValido('0999999999002')).toBe(false); // no termina en 001
  });

  it('accepts a cedula or a RUC by length', () => {
    expect(identificacionValida('1710034065')).toBe(true);
    expect(identificacionValida('1710034065001')).toBe(true);
    expect(identificacionValida('12345')).toBe(false);
  });
});
