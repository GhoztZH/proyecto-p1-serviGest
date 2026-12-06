import React, { useId } from 'react';

export interface OdinMarkProps {
  size?: number;
  className?: string;
}

/**
 * Isotipo de ODÍN: monograma abierto (anillo con apertura + punto central).
 * Usa `currentColor`, así que el color se controla con la propiedad CSS `color`
 * del elemento (ver `.marca__logo` en layout.css).
 */
export const OdinMark: React.FC<OdinMarkProps> = ({ size = 28, className }) => {
  const maskId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" className={className} aria-hidden="true">
      <mask id={maskId}>
        <rect x="0" y="0" width="28" height="28" fill="#fff" />
        <rect x="8.4" y="8.4" width="11.2" height="11.2" rx="3.2" fill="#000" />
        <rect x="18.4" y="3.6" width="8" height="8" fill="#000" />
      </mask>
      <rect x="3.6" y="3.6" width="20.8" height="20.8" rx="5.6" fill="currentColor" mask={`url(#${maskId})`} />
      <circle cx="14" cy="14" r="2.2" fill="currentColor" />
    </svg>
  );
};
