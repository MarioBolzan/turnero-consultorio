"use client";
import * as React from "react";
import { CalendarOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import type { ScheduleBlock, ScheduleRange } from "@/lib/types";
import { WEEKDAYS, formatDateShort, todayISO, toMinutes } from "@/lib/time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Editor de franjas horarias semanales de un profesional. Guarda cada cambio al instante. */
export function ScheduleEditor({ professionalId }: { professionalId: string }) {
  const { data, upsert, remove } = useStore();
  const ranges = data.schedules.filter((s) => s.professional_id === professionalId);

  async function update(r: ScheduleRange, patch: Partial<ScheduleRange>) {
    const next = { ...r, ...patch };
    if (toMinutes(next.end_time) <= toMinutes(next.start_time)) return toast.error("La hora de fin debe ser posterior al inicio.");
    const overlapping = ranges.find((x) => x.id !== r.id && x.weekday === next.weekday && toMinutes(next.start_time) < toMinutes(x.end_time) && toMinutes(next.end_time) > toMinutes(x.start_time));
    if (overlapping) return toast.error("La franja se superpone con otra del mismo día.");
    await upsert("schedules", next);
  }

  async function add(weekday: number) {
    const dayRanges = ranges.filter((r) => r.weekday === weekday).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const last = dayRanges[dayRanges.length - 1];
    const start = last ? last.end_time : "09:00";
    const sm = Math.min(toMinutes(start) + 60, 22 * 60);
    const em = Math.min(sm + 4 * 60, 23 * 60);
    if (em <= sm) return toast.error("No hay más lugar ese día.");
    const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    await upsert("schedules", { id: newId(), professional_id: professionalId, weekday, start_time: last ? fmt(sm) : "09:00", end_time: last ? fmt(em) : "13:00" });
  }

  return (
    <div className="divide-y rounded-xl border bg-white">
      {ORDER.map((wd) => {
        const day = ranges.filter((r) => r.weekday === wd).sort((a, b) => a.start_time.localeCompare(b.start_time));
        const on = day.length > 0;
        return (
          <div key={wd} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start">
            <div className="flex w-36 items-center gap-3 pt-1.5">
              <Switch checked={on} onCheckedChange={(v) => (v ? add(wd) : day.forEach((r) => remove("schedules", r.id)))} aria-label={`Atiende ${WEEKDAYS[wd]}`} />
              <span className={on ? "font-medium" : "text-muted-foreground"}>{WEEKDAYS[wd]}</span>
            </div>
            <div className="flex flex-1 flex-col gap-2">
              {!on && <span className="text-muted-foreground pt-1.5 text-sm">No atiende</span>}
              {day.map((r) => (
                <div key={r.id} className="flex items-center gap-2">
                  <Input type="time" className="w-32" value={r.start_time} onChange={(e) => e.target.value && update(r, { start_time: e.target.value })} />
                  <span className="text-muted-foreground text-sm">a</span>
                  <Input type="time" className="w-32" value={r.end_time} onChange={(e) => e.target.value && update(r, { end_time: e.target.value })} />
                  <Button variant="ghost" size="icon-sm" onClick={() => remove("schedules", r.id)} aria-label="Quitar franja"><Trash2 /></Button>
                </div>
              ))}
              {on && <Button variant="ghost" size="xs" className="w-fit" onClick={() => add(wd)}><Plus />Agregar franja</Button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Bloqueos de agenda (vacaciones, congresos, ausencias). */
export function BlocksEditor({ professionalId }: { professionalId: string }) {
  const { data, upsert, remove } = useStore();
  const blocks = data.blocks.filter((b) => b.professional_id === professionalId).sort((a, b) => a.date_from.localeCompare(b.date_from));
  const [form, setForm] = React.useState({ date_from: todayISO(), date_to: todayISO(), allDay: true, start_time: "09:00", end_time: "13:00", reason: "" });

  async function add() {
    if (form.date_to < form.date_from) return toast.error("La fecha hasta debe ser posterior a la fecha desde.");
    if (!form.allDay && form.end_time <= form.start_time) return toast.error("Revisá las horas del bloqueo.");
    const b: ScheduleBlock = {
      id: newId(),
      professional_id: professionalId,
      date_from: form.date_from,
      date_to: form.date_to,
      start_time: form.allDay ? null : form.start_time,
      end_time: form.allDay ? null : form.end_time,
      reason: form.reason.trim() || "Ausencia",
    };
    await upsert("blocks", b);
    toast.success("Bloqueo agregado. Esos horarios ya no se ofrecen online.");
    setForm({ ...form, reason: "" });
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <div className="grid gap-2"><Label>Desde</Label><Input type="date" value={form.date_from} onChange={(e) => setForm({ ...form, date_from: e.target.value, date_to: form.date_to < e.target.value ? e.target.value : form.date_to })} /></div>
        <div className="grid gap-2"><Label>Hasta</Label><Input type="date" value={form.date_to} onChange={(e) => setForm({ ...form, date_to: e.target.value })} /></div>
        <div className="flex items-center gap-2 pb-2"><Switch checked={form.allDay} onCheckedChange={(v) => setForm({ ...form, allDay: v })} /><Label>Día completo</Label></div>
        {!form.allDay && (
          <>
            <div className="grid gap-2"><Label>De</Label><Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></div>
            <div className="grid gap-2"><Label>A</Label><Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
          </>
        )}
        <div className="grid gap-2 lg:col-span-2"><Label>Motivo</Label><Input placeholder="Vacaciones, congreso…" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
        <Button onClick={add}><CalendarOff />Bloquear</Button>
      </div>
      <div className="grid gap-2">
        {blocks.length === 0 && <p className="text-muted-foreground text-sm">Sin bloqueos cargados.</p>}
        {blocks.map((b) => (
          <div key={b.id} className="flex items-center justify-between rounded-lg border bg-white px-3 py-2 text-sm">
            <div>
              <span className="font-medium">{b.reason}</span>
              <span className="text-muted-foreground"> · {formatDateShort(b.date_from)}{b.date_to !== b.date_from ? ` al ${formatDateShort(b.date_to)}` : ""} · {b.start_time ? `${b.start_time} a ${b.end_time}` : "día completo"}</span>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => remove("blocks", b.id)} aria-label="Eliminar bloqueo"><Trash2 /></Button>
          </div>
        ))}
      </div>
    </div>
  );
}
