import React, { useId } from 'react';

/**
 * Campo del sistema de diseño (DS · Átomos · Campo v2): Vacío, Lleno, Selector y Error.
 * Siempre con etiqueta visible. El error explica qué corregir.
 *
 * - Field: texto, correo, contraseña…
 * - SelectField: datos que viven en la base de datos (sedes, categorías, técnicos).
 * - TextAreaField: descripciones y comentarios largos.
 */
interface BaseCampo {
  label: string;
  error?: string | null;
  helperText?: string;
  /** Oculta la etiqueta visualmente (sigue disponible para lectores de pantalla). */
  ocultarEtiqueta?: boolean;
  className?: string;
}

interface EnvolturaProps extends BaseCampo {
  id: string;
  required?: boolean;
  children: React.ReactNode;
}

function Envoltura({ id, label, error, helperText, ocultarEtiqueta, required, className, children }: EnvolturaProps) {
  const mensaje = error || helperText;
  return (
    <div className={['campo', className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={ocultarEtiqueta ? 'solo-lectores' : 'campo__etiqueta'}>
        {label}
        {required && (
          <span className="campo__requerido" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {mensaje && (
        <span id={`${id}-mensaje`} className={error ? 'campo__mensaje campo__mensaje--error' : 'campo__mensaje'}>
          {mensaje}
        </span>
      )}
    </div>
  );
}

function propsControl(id: string, error: string | null | undefined, helperText: string | undefined, className?: string) {
  return {
    id,
    className: ['control', error && 'control--error', className].filter(Boolean).join(' '),
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || helperText ? `${id}-mensaje` : undefined,
  };
}

export interface FieldProps extends BaseCampo, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className'> {
  controlClassName?: string;
}

export const Field: React.FC<FieldProps> = ({ label, error, helperText, ocultarEtiqueta, className, controlClassName, id, ...props }) => {
  const autoId = useId();
  const campoId = id ?? autoId;
  return (
    <Envoltura id={campoId} label={label} error={error} helperText={helperText} ocultarEtiqueta={ocultarEtiqueta} required={props.required} className={className}>
      <input {...propsControl(campoId, error, helperText, controlClassName)} {...props} />
    </Envoltura>
  );
};

export interface SelectFieldProps extends BaseCampo, Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  children: React.ReactNode;
}

export const SelectField: React.FC<SelectFieldProps> = ({ label, error, helperText, ocultarEtiqueta, className, id, children, ...props }) => {
  const autoId = useId();
  const campoId = id ?? autoId;
  return (
    <Envoltura id={campoId} label={label} error={error} helperText={helperText} ocultarEtiqueta={ocultarEtiqueta} required={props.required} className={className}>
      <select {...propsControl(campoId, error, helperText)} {...props}>
        {children}
      </select>
    </Envoltura>
  );
};

export interface TextAreaFieldProps extends BaseCampo, Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {}

export const TextAreaField: React.FC<TextAreaFieldProps> = ({ label, error, helperText, ocultarEtiqueta, className, id, ...props }) => {
  const autoId = useId();
  const campoId = id ?? autoId;
  return (
    <Envoltura id={campoId} label={label} error={error} helperText={helperText} ocultarEtiqueta={ocultarEtiqueta} required={props.required} className={className}>
      <textarea {...propsControl(campoId, error, helperText)} {...props} />
    </Envoltura>
  );
};
