import type { Appointment, ScheduleBlock, ScheduleRange } from "./types";
import { addDays, fromMinutes, nowMinutes, overlaps, toMinutes, todayISO, weekdayOf } from "./time";

/** Intervalo ocupado de un profesional en una fecha (turno no cancelado o bloqueo). */
export interface BusyInterval {
  professional_id: string;
  date: string;
  start: number; // minutos desde 00:00
  end: number;
  kind: "appointment" | "block";
  ref_id?: string;
}

export function busyFromData(
  appointments: Appointment[],
  blocks: ScheduleBlock[],
  professionalId: string,
  dateFrom: string,
  dateTo: string,
  ignoreAppointmentId?: string
): BusyInterval[] {
  const out: BusyInterval[] = [];
  for (const a of appointments) {
    if (a.professional_id !== professionalId || a.status === "cancelado") continue;
    if (a.id === ignoreAppointmentId) continue;
    if (a.date < dateFrom || a.date > dateTo) continue;
    out.push({ professional_id: a.professional_id, date: a.date, start: toMinutes(a.start_time), end: toMinutes(a.end_time), kind: "appointment", ref_id: a.id });
  }
  for (const b of blocks) {
    if (b.professional_id !== professionalId) continue;
    if (b.date_to < dateFrom || b.date_from > dateTo) continue;
    // expandir el bloqueo día por día dentro del rango pedido
    let d = b.date_from < dateFrom ? dateFrom : b.date_from;
    const last = b.date_to > dateTo ? dateTo : b.date_to;
    while (d <= last) {
      out.push({
        professional_id: b.professional_id,
        date: d,
        start: b.start_time ? toMinutes(b.start_time) : 0,
        end: b.end_time ? toMinutes(b.end_time) : 24 * 60,
        kind: "block",
        ref_id: b.id,
      });
      d = addDays(d, 1);
    }
  }
  return out;
}

export interface SlotOptions {
  schedules: ScheduleRange[];
  busy: BusyInterval[];
  professionalId: string;
  date: string;
  durationMin: number;
  stepMin?: number;
  /** minutos de anticipación mínima para turnos del día de hoy */
  leadMin?: number;
}

/**
 * Motor de disponibilidad: cruza franjas laborales del día, duración exacta del servicio,
 * turnos agendados (no cancelados) y bloqueos, garantizando cero solapamientos.
 */
export function computeSlots({ schedules, busy, professionalId, date, durationMin, stepMin = 15, leadMin = 30 }: SlotOptions): string[] {
  const wd = weekdayOf(date);
  const ranges = schedules
    .filter((s) => s.professional_id === professionalId && s.weekday === wd)
    .map((s) => [toMinutes(s.start_time), toMinutes(s.end_time)] as const)
    .sort((a, b) => a[0] - b[0]);
  const dayBusy = busy.filter((b) => b.professional_id === professionalId && b.date === date);
  const isToday = date === todayISO();
  const minStart = isToday ? nowMinutes() + leadMin : -1;
  if (date < todayISO()) return [];

  const slots = new Set<number>();
  for (const [rs, re] of ranges) {
    for (let t = rs; t + durationMin <= re; t += stepMin) {
      if (t < minStart) continue;
      const end = t + durationMin;
      if (dayBusy.some((b) => overlaps(t, end, b.start, b.end))) continue;
      slots.add(t);
    }
  }
  return [...slots].sort((a, b) => a - b).map(fromMinutes);
}

/** Valida que un turno puntual no se solape con nada (para alta manual / reprogramación). */
export function hasConflict(busy: BusyInterval[], professionalId: string, date: string, start: string, end: string): BusyInterval | null {
  const s = toMinutes(start);
  const e = toMinutes(end);
  return busy.find((b) => b.professional_id === professionalId && b.date === date && overlaps(s, e, b.start, b.end)) ?? null;
}

/** Indica si la fecha cae dentro de la jornada laboral del profesional. */
export function isWithinSchedule(schedules: ScheduleRange[], professionalId: string, date: string, start: string, end: string): boolean {
  const wd = weekdayOf(date);
  const s = toMinutes(start);
  const e = toMinutes(end);
  return schedules.some((r) => r.professional_id === professionalId && r.weekday === wd && s >= toMinutes(r.start_time) && e <= toMinutes(r.end_time));
}
