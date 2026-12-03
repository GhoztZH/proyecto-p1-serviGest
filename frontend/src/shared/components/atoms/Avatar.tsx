import React from 'react';
import { User } from 'lucide-react';

/**
 * Avatar (DS · Átomos · Avatar): icono de persona sobre el color del rol.
 * Tamaños: s (24) listas · m (32) barras · l (48) tarjetas · xl (72) perfil.
 */
export interface AvatarProps {
  size?: 's' | 'm' | 'l' | 'xl';
  /** Nombre de la persona, para lectores de pantalla. */
  nombre?: string;
}

export const Avatar: React.FC<AvatarProps> = ({ size = 'm', nombre }) => (
  <span className={`avatar avatar--${size}`} role={nombre ? 'img' : undefined} aria-label={nombre} aria-hidden={nombre ? undefined : true}>
    <User strokeWidth={2} aria-hidden="true" />
  </span>
);
