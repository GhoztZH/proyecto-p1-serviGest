import React, { createContext, useContext, useEffect, useState } from 'react';

/**
 * Miga de pan de la barra superior ("Inicio / Solicitudes / SG-0142").
 * Por defecto se deriva del menú; una pantalla puede fijar la suya con `useMigas`.
 */
export interface Miga {
  texto: string;
  ruta?: string;
}

interface MigasContextType {
  migas: Miga[] | null;
  setMigas: (migas: Miga[] | null) => void;
}

const MigasContext = createContext<MigasContextType>({ migas: null, setMigas: () => undefined });

export const MigasProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [migas, setMigas] = useState<Miga[] | null>(null);
  return <MigasContext.Provider value={{ migas, setMigas }}>{children}</MigasContext.Provider>;
};

export function useMigasActuales(): Miga[] | null {
  return useContext(MigasContext).migas;
}

/**
 * Fija la miga de la pantalla actual (sin "Inicio", que se agrega siempre).
 * Ejemplo: useMigas([{ texto: 'Solicitudes', ruta: '/requests' }, { texto: s.codigo }]);
 */
export function useMigas(migas: Miga[] | null): void {
  const { setMigas } = useContext(MigasContext);
  const clave = JSON.stringify(migas);
  useEffect(() => {
    setMigas(clave === 'null' ? null : (JSON.parse(clave) as Miga[]));
    return () => setMigas(null);
  }, [clave, setMigas]);
}
