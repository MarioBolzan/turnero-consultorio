"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Armchair, CalendarDays, CalendarOff, Clock, FileText, LogOut, Search, ShieldPlus, Users, UserX } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Appointment } from "@/lib/types";
import { addDays, ageFrom, formatDateLong, formatDayChip, nowMinutes, relativeDayLabel, todayISO, toMinutes } from "@/lib/time";
import { patientName, proName } from "@/lib/format";
import { Brand } from "@/components/brand";
import { DemoBanner } from "@/components/demo-banner";
import { StatusBadge } from "@/components/status-badge";
import { PatientRecordSheet } from "@/components/shared/patient-record-sheet";
import { ScheduleEditor, BlocksEditor } from "@/components/shared/schedule-editor";
import { useAppointmentActions } from "@/components/shared/appointment-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export default function ProfessionalPortal() {
  const { data, session, signOut } = useStore();
  const router = useRouter();
  const pro = data.professionals.find((p) => p.id === session?.professional_id);
  const [date, setDate] = React.useState(todayISO());
  const [record, setRecord] = React.useState<{ patientId: string; appt: Appointment | null } | null>(null);
  const [q, setQ] = React.useState("");
  const { setStatus } = useAppointmentActions();

  if (!pro) return <div className="p-10 text-center text-sm">Tu usuario no está vinculado a un profesional.</div>;

  // Solo su propia agenda
  const mine = data.appointments.filter((a) => a.professional_id === pro.id);
  const dayList = mine.filter((a) => a.date === date && a.status !== "cancelado").sort((a, b) => a.start_time.localeCompare(b.start_time));
  const waiting = mine.filter((a) => a.date === todayISO() && a.status === "en_sala").sort((a, b) => a.start_time.localeCompare(b.start_time));
  const current = waiting[0];
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayISO(), i));
  const myPatientIds = [...new Set(mine.map((a) => a.patient_id))];
  const t = q.trim().toLowerCase();
  const myPatients = data.patients.filter((p) => myPatientIds.includes(p.id) && (!t || p.dni.includes(t) || `${p.first_name} ${p.last_name}`.toLowerCase().includes(t)));
  const now = nowMinutes();

  const open = (a: Appointment) => setRecord({ patientId: a.patient_id, appt: a });

  return (
    <div className="flex min-h-screen flex-col bg-slate-50/50">
      <DemoBanner />
      <header className="sticky top-0 z-20 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Brand subtitle="Portal del profesional" />
          <div className="flex items-center gap-3">
            <div className="hidden text-right text-sm sm:block">
              <div className="font-medium">{proName(pro)}</div>
              <div className="text-muted-foreground text-xs">{data.specialties.find((s) => s.id === pro.specialty_id)?.name}</div>
            </div>
            <div className="grid size-9 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: pro.color }}>{pro.first_name[0]}{pro.last_name[0]}</div>
            <Button variant="ghost" size="icon" onClick={async () => { await signOut(); router.push("/login"); }} aria-label="Cerrar sesión"><LogOut /></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Tabs defaultValue="agenda">
          <TabsList className="mb-4">
            <TabsTrigger value="agenda"><CalendarDays />Mi agenda</TabsTrigger>
            <TabsTrigger value="pacientes"><Users />Mis pacientes</TabsTrigger>
            <TabsTrigger value="horarios"><Clock />Mis horarios</TabsTrigger>
          </TabsList>

          <TabsContent value="agenda" className="grid gap-5">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{date === todayISO() ? "Mi agenda de hoy" : `Agenda · ${relativeDayLabel(date)}`}</h1>
              <p className="text-muted-foreground text-sm">{formatDateLong(date)} · {dayList.length} turnos</p>
            </div>

            {current && date === todayISO() && (
              <div className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-white p-5 shadow-sm" data-testid="current-patient">
                <div className="flex items-center gap-2 text-sm font-medium text-violet-700"><Armchair className="size-4" />Paciente en sala de espera</div>
                <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xl font-semibold">{patientName(data.patients.find((p) => p.id === current.patient_id))}</div>
                    <div className="text-muted-foreground text-sm">
                      Turno {current.start_time} hs · {data.services.find((s) => s.id === current.service_id)?.name} · llegó {current.arrived_at}
                    </div>
                    {data.patients.find((p) => p.id === current.patient_id)?.allergies && (
                      <div className="mt-1 text-sm font-medium text-red-600">⚠ {data.patients.find((p) => p.id === current.patient_id)?.allergies}</div>
                    )}
                  </div>
                  <Button size="lg" onClick={() => open(current)}><FileText />Abrir Ficha e Historia Clínica</Button>
                </div>
                {waiting.length > 1 && <div className="text-muted-foreground mt-3 text-xs">+{waiting.length - 1} paciente(s) más esperando</div>}
              </div>
            )}

            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {days.map((d) => {
                const c = formatDayChip(d);
                const n = mine.filter((a) => a.date === d && a.status !== "cancelado").length;
                return (
                  <button key={d} onClick={() => setDate(d)} className={cn("flex w-16 shrink-0 cursor-pointer flex-col items-center rounded-xl border bg-white py-2 transition", d === date ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>
                    <span className="text-[11px] uppercase">{d === todayISO() ? "Hoy" : c.weekday}</span>
                    <span className="text-lg font-semibold">{c.day}</span>
                    <span className="text-[11px]">{n} turnos</span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-2">
              {dayList.length === 0 && <p className="text-muted-foreground rounded-xl border border-dashed bg-white p-10 text-center text-sm">Sin turnos para este día.</p>}
              {dayList.map((a) => {
                const p = data.patients.find((x) => x.id === a.patient_id);
                const sv = data.services.find((x) => x.id === a.service_id);
                const ins = data.insurances.find((x) => x.id === p?.insurance_id);
                const isNow = date === todayISO() && toMinutes(a.start_time) <= now && toMinutes(a.end_time) > now;
                return (
                  <div key={a.id} className={cn("flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-xs sm:flex-row sm:items-center", a.status === "en_sala" && "border-violet-300 ring-2 ring-violet-100", isNow && "border-primary")} data-testid="pro-appointment">
                    <div className="w-16 shrink-0">
                      <div className="text-lg font-semibold tabular-nums">{a.start_time}</div>
                      <div className="text-muted-foreground text-xs">{sv?.duration_min} min</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{patientName(p)}</span>
                        <StatusBadge status={a.status} />
                        {isNow && <span className="text-primary text-xs font-medium">● Ahora</span>}
                      </div>
                      <div className="text-muted-foreground text-sm">
                        {sv?.name} · {ageFrom(p?.birth_date ?? null) ?? "—"} años · <ShieldPlus className="inline size-3" /> {ins?.name ?? "Particular"}
                      </div>
                      {p?.allergies && <div className="text-xs font-medium text-red-600">⚠ {p.allergies}</div>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(a.status === "pendiente" || a.status === "confirmado") && date <= todayISO() && (
                        <Button variant="ghost" size="sm" onClick={() => setStatus(a, "ausente")}><UserX />Ausente</Button>
                      )}
                      <Button variant={a.status === "en_sala" ? "default" : "outline"} size="sm" onClick={() => open(a)}><FileText />Abrir Ficha e Historia Clínica</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="pacientes" className="grid gap-4">
            <div className="relative max-w-md">
              <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
              <Input className="bg-white pl-9" placeholder="Buscar paciente por DNI o nombre…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {myPatients.map((p) => (
                <button key={p.id} onClick={() => setRecord({ patientId: p.id, appt: null })} className="hover:border-primary flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-3 text-left transition">
                  <div className="bg-accent text-primary grid size-10 place-items-center rounded-full text-sm font-semibold">{p.first_name[0]}{p.last_name[0]}</div>
                  <div className="flex-1">
                    <div className="font-medium">{patientName(p)}</div>
                    <div className="text-muted-foreground text-xs">DNI {p.dni} · {data.clinical_records.filter((r) => r.patient_id === p.id).length} evoluciones</div>
                  </div>
                  <FileText className="text-muted-foreground size-4" />
                </button>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="horarios" className="grid gap-6">
            <section>
              <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><Clock className="size-5" />Mis días y franjas de atención</h2>
              <p className="text-muted-foreground mb-3 text-sm">Podés tener varias franjas por día (ej. martes 09:00 a 13:00 y 16:00 a 20:00). Se aplican al instante en la reserva online.</p>
              <ScheduleEditor professionalId={pro.id} />
            </section>
            <section>
              <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><CalendarOff className="size-5" />Vacaciones y ausencias</h2>
              <p className="text-muted-foreground mb-3 text-sm">Bloqueá días completos o franjas puntuales.</p>
              <BlocksEditor professionalId={pro.id} />
            </section>
          </TabsContent>
        </Tabs>
      </main>

      <PatientRecordSheet
        patientId={record?.patientId ?? null}
        open={!!record}
        onOpenChange={(v) => !v && setRecord(null)}
        appointment={record?.appt ? data.appointments.find((a) => a.id === record.appt!.id) ?? null : null}
        authorProfessionalId={pro.id}
      />
    </div>
  );
}
