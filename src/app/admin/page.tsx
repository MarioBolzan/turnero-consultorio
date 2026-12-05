"use client";
import * as React from "react";
import { CalendarCheck, CheckCircle2, DollarSign, Plus, Armchair, UserX } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Appointment, AppointmentStatus } from "@/lib/types";
import { todayISO } from "@/lib/time";
import { money, proName, STATUS } from "@/lib/format";
import { PageHeader } from "@/components/admin/admin-shell";
import { DayNav } from "@/components/shared/day-nav";
import { AppointmentRow } from "@/components/shared/appointment-row";
import { AppointmentDialog } from "@/components/shared/appointment-dialog";
import { PatientRecordSheet } from "@/components/shared/patient-record-sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const { data } = useStore();
  const [date, setDate] = React.useState(todayISO());
  const [pro, setPro] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<AppointmentStatus | "all">("all");
  const [editing, setEditing] = React.useState<Appointment | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [recordOf, setRecordOf] = React.useState<string | null>(null);

  const dayAppts = data.appointments.filter((a) => a.date === date && (pro === "all" || a.professional_id === pro));
  const list = dayAppts.filter((a) => statusFilter === "all" || a.status === statusFilter).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const active = dayAppts.filter((a) => a.status !== "cancelado");
  const income = dayAppts.filter((a) => a.payment_status !== "pendiente").reduce((s, a) => s + (a.amount || 0), 0);
  const waiting = dayAppts.filter((a) => a.status === "en_sala").sort((a, b) => (a.arrived_at ?? "").localeCompare(b.arrived_at ?? ""));

  const kpis = [
    { label: "Turnos del día", value: active.length, icon: CalendarCheck, tone: "text-sky-600 bg-sky-50" },
    { label: "En sala de espera", value: waiting.length, icon: Armchair, tone: "text-violet-600 bg-violet-50" },
    { label: "Atendidos", value: dayAppts.filter((a) => a.status === "atendido").length, icon: CheckCircle2, tone: "text-emerald-600 bg-emerald-50" },
    { label: "Ausentes", value: dayAppts.filter((a) => a.status === "ausente").length, icon: UserX, tone: "text-orange-600 bg-orange-50" },
    { label: "Ingresos del día", value: money(income), icon: DollarSign, tone: "text-teal-700 bg-teal-50" },
  ];

  return (
    <>
      <PageHeader title="Tablero del día" description="Sala de espera y flujo de atención en tiempo real.">
        <Button onClick={() => setCreating(true)}><Plus />Nuevo turno</Button>
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <DayNav date={date} onChange={setDate} />
        <Select value={pro} onValueChange={setPro}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los profesionales</SelectItem>
            {data.professionals.map((p) => <SelectItem key={p.id} value={p.id}>{proName(p)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => (
          <Card key={k.label} className="gap-0 py-4">
            <CardContent className="flex items-center gap-3 px-4">
              <div className={cn("grid size-10 place-items-center rounded-lg", k.tone)}><k.icon className="size-5" /></div>
              <div>
                <div className="text-xl font-semibold tabular-nums" data-testid={`kpi-${k.label}`}>{k.value}</div>
                <div className="text-muted-foreground text-xs">{k.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {waiting.length > 0 && (
        <div className="mb-6 rounded-xl border border-violet-200 bg-violet-50/60 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-violet-900"><Armchair className="size-4" />Sala de espera ahora</div>
          <div className="flex flex-wrap gap-2">
            {waiting.map((a) => {
              const p = data.patients.find((x) => x.id === a.patient_id);
              const pr = data.professionals.find((x) => x.id === a.professional_id);
              return (
                <div key={a.id} className="flex items-center gap-2 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm">
                  <span className="size-2 rounded-full" style={{ background: pr?.color }} />
                  <span className="font-medium">{p?.first_name} {p?.last_name}</span>
                  <span className="text-muted-foreground">→ {pr?.first_name} {pr?.last_name} · {a.start_time} (llegó {a.arrived_at})</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["all", "pendiente", "confirmado", "en_sala", "atendido", "ausente", "cancelado"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn("cursor-pointer rounded-full border px-3 py-1 text-xs transition", statusFilter === s ? "bg-foreground text-background" : "bg-white hover:bg-accent")}
          >
            {s === "all" ? `Todos (${dayAppts.length})` : `${STATUS[s].label} (${dayAppts.filter((a) => a.status === s).length})`}
          </button>
        ))}
      </div>

      <div className="grid gap-2">
        {list.length === 0 && <p className="text-muted-foreground rounded-xl border border-dashed p-10 text-center text-sm">No hay turnos para mostrar.</p>}
        {list.map((a) => (
          <AppointmentRow key={a.id} a={a} onEdit={() => setEditing(a)} onOpenRecord={() => setRecordOf(a.patient_id)} />
        ))}
      </div>

      <AppointmentDialog open={creating || !!editing} onOpenChange={(v) => { if (!v) { setCreating(false); setEditing(null); } }} appointment={editing} defaults={{ date, professional_id: pro !== "all" ? pro : undefined }} />
      <PatientRecordSheet patientId={recordOf} open={!!recordOf} onOpenChange={(v) => !v && setRecordOf(null)} canEditPatient />
    </>
  );
}
