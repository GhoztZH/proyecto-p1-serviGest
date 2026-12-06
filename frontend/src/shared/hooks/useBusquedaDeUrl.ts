import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Permite abrir un listado ya filtrado con `?q=texto` (lo usa la búsqueda global).
 * Llama a `aplicar` cuando el parámetro `q` aparece o cambia; el listado conserva su propio debounce.
 */
export function useBusquedaDeUrl(aplicar: (q: string) => void): void {
  const [params] = useSearchParams();
  const q = params.get('q');
  const ultima = useRef(aplicar);
  ultima.current = aplicar;
  useEffect(() => {
    if (q !== null) ultima.current(q);
  }, [q]);
}
