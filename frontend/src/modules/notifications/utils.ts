/** Tiempo relativo en español para las filas de notificación ("Hace 10 min", "Hace 1 h", "Hace 3 días"). */
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const segundos = Math.max(0, Math.floor((ahora.getTime() - new Date(iso).getTime()) / 1000));
  if (segundos < 60) return 'Hace un momento';
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 30) return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`;
  return new Date(iso).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
}
