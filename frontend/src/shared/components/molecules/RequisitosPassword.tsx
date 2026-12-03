import React from 'react';
import { Check, Circle } from 'lucide-react';

/**
 * Requisitos de contraseña visibles antes de escribir (heurística H5, anotaciones de Figma).
 * Mismas reglas que valida la API: mínimo 8 caracteres, una letra y un número.
 */
export function requisitosPassword(password: string, confirmacion?: string) {
  const lista = [
    { texto: 'Mínimo 8 caracteres', ok: password.length >= 8 },
    { texto: 'Al menos una letra', ok: /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password) },
    { texto: 'Al menos un número', ok: /\d/.test(password) },
  ];
  if (confirmacion !== undefined) {
    lista.push({ texto: 'Ambas contraseñas coinciden', ok: password.length > 0 && password === confirmacion });
  }
  return { lista, cumple: lista.every((r) => r.ok) };
}

export const RequisitosPassword: React.FC<{ password: string; confirmacion?: string }> = ({ password, confirmacion }) => {
  const { lista } = requisitosPassword(password, confirmacion);
  return (
    <ul className="requisitos" aria-label="Requisitos de la contraseña">
      {lista.map((r) => (
        <li key={r.texto} className={r.ok ? 'requisitos__item requisitos__item--ok' : 'requisitos__item'}>
          {r.ok ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
          {r.texto}
          <span className="solo-lectores">{r.ok ? ' (cumplido)' : ' (pendiente)'}</span>
        </li>
      ))}
    </ul>
  );
};
