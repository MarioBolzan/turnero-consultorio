"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Appointment } from "@/lib/types";
import { addDays, formatDayChip, startOfWeek, todayISO } from "@/lib/time";
import { proName, STATUS, STATUS_ORDER } from "@/lib/format";
import { PageHeader } from "@/components/admin/admin-shell";
import { DayNav } from "@/components/shared/day-nav";
import { TimeGrid, type GridColumn } from "@/components/shared/time-grid";
import { AppointmentDialog, type AppointmentDefaults } from "@/components/shared/appointment-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export default function AgendaPage() {
  const { data } = useStore();
  const [view, setView] = React.useState<"dia" | "semana">("dia");
  const [date, setDate] = React.useState(todayISO());
  const [pro, setPro] = React.useState<string>("all");
  const [editing, setEditing] = React.useState<Appointment | null>(null);
  const [creating, setCreating] = React.useState<AppointmentDefaults | null>(null);

  const pros = data.professionals.filter((p) => p.active);
  const weekPro = pro === "all" ? pros[0]?.id : pro;
  let columns: GridColumn[] = [];
  if (view === "dia") {
    columns = pros.filter((p) => pro === "all" || p.id === pro).map((p) => ({
      key: p.id,
      professional: p,
      date,
      label: <span className="inline-flex items-center gap-1.5 font-medium"><span className="size-2 rounded-full" style={{ background: p.color }} />{proName(p)}</span>,
    }));
  } else {
    const p = pros.find((x) => x.id === weekPro);
    const monday = startOfWeek(date);
    if (p)
      columns = Array.from({ length: 6 }, (_, i) => {
        const d = addDays(monday, i);
        const chip = formatDayChip(d);
        return { key: d, professional: p, date: d, label: <span className={cn("font-medium", d === todayISO() && "text-primary")}>{chip.weekday} {chip.day}/{chip.month}</span> };
      });
  }

  return (
    <>
      <PageHeader title="Agenda" description="Vista diaria multi-profesional o semanal por profesional. Hacé clic en un hueco para agendar.">
        <Button onClick={() => setCreating({ date, professional_id: pro !== "all" ? pro : undefined })}><Plus />Agendar turno</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={view} onValueChange={(v) => setView(v as "dia" | "semana")}>
          <TabsList>
            <TabsTrigger value="dia">Día</TabsTrigger>
            <TabsTrigger value="semana">Semana</TabsTrigger>
          </TabsList>
        </Tabs>
        <DayNav date={date} onChange={setDate} step={view === "dia" ? 1 : 7} />
        <Select value={view === "semana" ? weekPro ?? "" : pro} onValueChange={setPro}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            {view === "dia" && <SelectItem value="all">Todos los profesionales</SelectItem>}
            {pros.map((p) => <SelectItem key={p.id} value={p.id}>{proName(p)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="text-muted-foreground mb-3 flex flex-wrap gap-3 text-xs">
        {STATUS_ORDER.filter((s) => s !== "cancelado").map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5"><span className={cn("size-2 rounded-full", STATUS[s].dot)} />{STATUS[s].label}</span>
        ))}
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border bg-[repeating-linear-gradient(135deg,#f8fafc,#f8fafc_3px,#e2e8f0_3px,#e2e8f0_6px)]" />Fuera de horario</span>
      </div>
      <TimeGrid columns={columns} onSlotClick={(c, t) => setCreating({ date: c.date, professional_id: c.professional.id, start_time: t })} onAppointmentClick={setEditing} />
      <AppointmentDialog open={!!creating || !!editing} onOpenChange={(v) => { if (!v) { setCreating(null); setEditing(null); } }} appointment={editing} defaults={creating ?? undefined} />
    </>
  );
}
