// Utilidades de fecha/hora en horario local, sin depender de zonas horarias del servidor.

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function weekdayOf(iso: string): number {
  return parseISODate(iso).getDay();
}

export function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export function nowHHMM(): string {
  return fromMinutes(nowMinutes());
}

export function formatDateLong(iso: string): string {
  const d = parseISODate(iso);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export function formatDateShort(iso: string): string {
  const d = parseISODate(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export function formatDayChip(iso: string): { weekday: string; day: number; month: string } {
  const d = parseISODate(iso);
  return { weekday: WEEKDAYS_SHORT[d.getDay()], day: d.getDate(), month: MONTHS_SHORT[d.getMonth()] };
}

export function relativeDayLabel(iso: string): string {
  const t = todayISO();
  if (iso === t) return "Hoy";
  if (iso === addDays(t, 1)) return "Mañana";
  if (iso === addDays(t, -1)) return "Ayer";
  return formatDateLong(iso);
}

export function startOfWeek(iso: string): string {
  const wd = weekdayOf(iso);
  const diff = wd === 0 ? -6 : 1 - wd; // semana de lunes a domingo
  return addDays(iso, diff);
}

export function ageFrom(birth: string | null): number | null {
  if (!birth) return null;
  const b = parseISODate(birth);
  const n = new Date();
  let age = n.getFullYear() - b.getFullYear();
  const m = n.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < b.getDate())) age--;
  return age;
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  // inicio_nuevo < fin_existente AND fin_nuevo > inicio_existente
  return aStart < bEnd && aEnd > bStart;
}
