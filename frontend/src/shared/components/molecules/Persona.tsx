import React from 'react';
import { Avatar, type AvatarProps } from '../atoms/Avatar.js';

/** Persona (DS · Células · Persona): avatar + nombre + dato secundario. */
export interface PersonaProps {
  nombre: string;
  detalle?: React.ReactNode;
  size?: AvatarProps['size'];
}

export const Persona: React.FC<PersonaProps> = ({ nombre, detalle, size = 'm' }) => (
  <div className="persona">
    <Avatar size={size} />
    <div className="persona__textos">
      <span className="persona__nombre">{nombre}</span>
      {detalle && <span className="nota">{detalle}</span>}
    </div>
  </div>
);
