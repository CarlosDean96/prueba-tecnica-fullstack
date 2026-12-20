const DESFASE_MS = 5 * 60 * 60 * 1000;

export function fechaBogota(instante: Date): string {
  return new Date(instante.getTime() - DESFASE_MS).toISOString().slice(0, 10);
}

export function finDelDia(fecha: string): Date {
  return new Date(inicioDelDia(fecha).getTime() + 24 * 60 * 60 * 1000);
}

export function inicioDelDia(fecha: string): Date {
  return new Date(`${fecha}T00:00:00-05:00`);
}

export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(fecha);
}

export function fechaExigible(periodo: string, diaCobro: number): string {
  const [anio, mes] = periodo.split("-").map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${periodo}-${String(Math.min(diaCobro, ultimo)).padStart(2, "0")}`;
}

export function periodoSiguiente(periodo: string): string {
  const [anio, mes] = periodo.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes, 1)).toISOString().slice(0, 7);
}
