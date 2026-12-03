import { useCallback, useEffect, useState } from 'react';

/**
 * Tema claro / oscuro.
 *
 * - Sin preferencia guardada se sigue el sistema operativo (tokens.css usa prefers-color-scheme).
 * - Al elegir un tema se fija `data-theme` en <html> y se guarda en localStorage.
 * - La pantalla Configuración (cuando exista) puede reutilizar `guardarTema` para la opción "Sistema".
 */
export type Tema = 'light' | 'dark';

const CLAVE = 'tema';

function temaGuardado(): Tema | null {
  try {
    const valor = localStorage.getItem(CLAVE);
    return valor === 'light' || valor === 'dark' ? valor : null;
  } catch {
    return null;
  }
}

function temaDelSistema(): Tema {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Aplica la preferencia guardada antes del primer render (evita el destello de tema). */
export function aplicarTemaInicial(): void {
  const tema = temaGuardado();
  if (tema) document.documentElement.setAttribute('data-theme', tema);
}

/** Guarda un tema o, con `null`, vuelve a seguir al sistema. */
export function guardarTema(tema: Tema | null): void {
  try {
    if (tema) localStorage.setItem(CLAVE, tema);
    else localStorage.removeItem(CLAVE);
  } catch {
    /* almacenamiento no disponible: el tema dura solo esta sesión */
  }
  if (tema) document.documentElement.setAttribute('data-theme', tema);
  else document.documentElement.removeAttribute('data-theme');
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(() => temaGuardado() ?? temaDelSistema());

  // Si no hay preferencia guardada, acompaña los cambios del sistema.
  useEffect(() => {
    const consulta = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!consulta) return;
    const alCambiar = () => {
      if (!temaGuardado()) setTema(consulta.matches ? 'dark' : 'light');
    };
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, []);

  const alternar = useCallback(() => {
    setTema((actual) => {
      const siguiente: Tema = actual === 'dark' ? 'light' : 'dark';
      guardarTema(siguiente);
      return siguiente;
    });
  }, []);

  return { tema, alternar };
}
