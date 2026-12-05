"use client";
import * as React from "react";
import type { Appointment, Professional } from "@/lib/types";
import { useStore } from "@/lib/store";
import { busyFromData } from "@/lib/availability";
import { fromMinutes, toMinutes, weekdayOf } from "@/lib/time";
import { STATUS } from "@/lib/format";
import { cn } from "@/lib/utils";

const START = 8 * 60;
const END = 21 * 60;
const PX = 1.4; // px por minuto

export interface GridColumn {
  key: string;
  label: React.ReactNode;
  professional: Professional;
  date: string;
}

/** Grilla horaria tipo calendario: columnas por profesional (vista diaria) o por día (vista semanal). */
export function TimeGrid({ columns, onSlotClick, onAppointmentClick }: { columns: GridColumn[]; onSlotClick: (c: GridColumn, time: string) => void; onAppointmentClick: (a: Appointment) => void }) {
  const { data } = useStore();
  const hours: number[] = [];
  for (let m = START; m < END; m += 60) hours.push(m);
  const height = (END - START) * PX;

  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `56px repeat(${columns.length}, minmax(150px, 1fr))` }}>
        <div className="bg-muted/40 sticky left-0 z-10 border-b" />
        {columns.map((c) => (
          <div key={c.key} className="bg-muted/40 border-b border-l px-2 py-2 text-center text-sm">{c.label}</div>
        ))}
        <div className="bg-white sticky left-0 z-10 border-r" style={{ height }}>
          {hours.map((m) => (
            <div key={m} className="text-muted-foreground relative text-[11px]" style={{ height: 60 * PX }}>
              <span className="absolute -top-2 right-1">{fromMinutes(m)}</span>
            </div>
          ))}
        </div>
        {columns.map((c) => {
          const wd = weekdayOf(c.date);
          const ranges = data.schedules.filter((s) => s.professional_id === c.professional.id && s.weekday === wd);
          const blocks = busyFromData([], data.blocks, c.professional.id, c.date, c.date);
          const appts = data.appointments.filter((a) => a.professional_id === c.professional.id && a.date === c.date && a.status !== "cancelado");
          return (
            <div
              key={c.key}
              className="relative cursor-copy border-l bg-[repeating-linear-gradient(135deg,#f8fafc,#f8fafc_6px,#f1f5f9_6px,#f1f5f9_12px)]"
              style={{ height }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const min = START + Math.floor((e.clientY - rect.top) / PX / 15) * 15;
                onSlotClick(c, fromMinutes(min));
              }}
            >
              {ranges.map((r) => (
                <div key={r.id} className="absolute inset-x-0 bg-white" style={{ top: (toMinutes(r.start_time) - START) * PX, height: (toMinutes(r.end_time) - toMinutes(r.start_time)) * PX }} />
              ))}
              {hours.map((m) => (
                <div key={m} className="pointer-events-none absolute inset-x-0 border-t border-slate-100" style={{ top: (m - START) * PX }} />
              ))}
              {blocks.map((b, i) => (
                <div key={i} className="pointer-events-none absolute inset-x-1 rounded-md border border-dashed border-slate-300 bg-slate-100/90 p-1 text-[11px] text-slate-500" style={{ top: Math.max(0, b.start - START) * PX, height: (Math.min(END, b.end) - Math.max(START, b.start)) * PX }}>
                  Bloqueado · {data.blocks.find((x) => x.id === b.ref_id)?.reason}
                </div>
              ))}
              {appts.map((a) => {
                const p = data.patients.find((x) => x.id === a.patient_id);
                const sv = data.services.find((x) => x.id === a.service_id);
                const top = (toMinutes(a.start_time) - START) * PX;
                const h = (toMinutes(a.end_time) - toMinutes(a.start_time)) * PX;
                return (
                  <button
                    key={a.id}
                    onClick={(e) => { e.stopPropagation(); onAppointmentClick(a); }}
                    className={cn("absolute inset-x-1 cursor-pointer overflow-hidden rounded-md border px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-xs transition hover:z-10 hover:shadow-md", STATUS[a.status].className)}
                    style={{ top, height: Math.max(h - 2, 18), borderLeft: `3px solid ${sv?.color ?? c.professional.color}` }}
                  >
                    <div className="font-semibold">{a.start_time} {p?.first_name} {p?.last_name}</div>
                    {h > 30 && <div className="truncate opacity-80">{sv?.name}</div>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
