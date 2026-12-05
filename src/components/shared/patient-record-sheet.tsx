"use client";
import * as React from "react";
import { AlertTriangle, CalendarDays, CheckCircle2, ClipboardPlus, FileText, IdCard, Mail, Pencil, Phone, ShieldPlus } from "lucide-react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import type { Appointment, ClinicalRecord } from "@/lib/types";
import { ageFrom, formatDateLong, formatDateShort, todayISO } from "@/lib/time";
import { patientName, proName } from "@/lib/format";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { StatusBadge, PaymentBadge } from "@/components/status-badge";
import { PatientFormDialog } from "./patient-form";

export function PatientRecordSheet({
  patientId,
  open,
  onOpenChange,
  appointment,
  authorProfessionalId,
  canEditPatient,
}: {
  patientId: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** turno en curso (vista profesional): habilita cargar evolución y finalizar atención */
  appointment?: Appointment | null;
  authorProfessionalId?: string | null;
  canEditPatient?: boolean;
}) {
  const { data } = useStore();
  const patient = data.patients.find((p) => p.id === patientId) ?? null;
  const [editing, setEditing] = React.useState(false);

  if (!patient) return null;
  const insurance = data.insurances.find((i) => i.id === patient.insurance_id);
  const records = data.clinical_records.filter((r) => r.patient_id === patient.id).sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at));
  const appts = data.appointments.filter((a) => a.patient_id === patient.id).sort((a, b) => (b.date + b.start_time).localeCompare(a.date + a.start_time));
  const age = ageFrom(patient.birth_date);
  const canWrite = !!authorProfessionalId;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl">
        <SheetHeader className="border-b pb-4">
          <div className="flex items-start gap-3 pr-8">
            <div className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-full text-lg font-semibold">
              {patient.first_name[0]}{patient.last_name[0]}
            </div>
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-xl">{patientName(patient)}</SheetTitle>
              <SheetDescription>
                {age != null ? `${age} años · ` : ""}Paciente desde {formatDateShort(patient.created_at.slice(0, 10))}
              </SheetDescription>
            </div>
            {canEditPatient && <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil />Editar</Button>}
          </div>
          <div className="text-muted-foreground mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            <span className="inline-flex items-center gap-2"><IdCard className="size-4" />DNI {patient.dni}</span>
            <span className="inline-flex items-center gap-2"><Phone className="size-4" />{patient.phone || "—"}</span>
            <span className="inline-flex items-center gap-2"><ShieldPlus className="size-4" />{insurance ? `${insurance.name} · ${patient.member_number ?? "s/n"}` : "Particular"}</span>
            <span className="inline-flex items-center gap-2"><Mail className="size-4" />{patient.email || "—"}</span>
          </div>
        </SheetHeader>

        <div className="grid gap-4 px-4 pb-6">
          {patient.allergies ? (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Alergias / contraindicaciones</AlertTitle>
              <AlertDescription>{patient.allergies}</AlertDescription>
            </Alert>
          ) : (
            <p className="text-muted-foreground flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-emerald-600" />Sin alergias registradas.</p>
          )}
          {patient.notes && <p className="bg-muted rounded-lg p-3 text-sm"><span className="font-medium">Observaciones: </span>{patient.notes}</p>}

          {canWrite && authorProfessionalId && (
            <EvolutionForm key={appointment?.id ?? "libre"} patientId={patient.id} appointment={appointment ?? null} authorProfessionalId={authorProfessionalId} onFinished={() => onOpenChange(false)} />
          )}

          <Tabs defaultValue="historia">
            <TabsList>
              <TabsTrigger value="historia"><FileText />Historia clínica ({records.length})</TabsTrigger>
              <TabsTrigger value="turnos"><CalendarDays />Turnos ({appts.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="historia">
              {records.length === 0 && <p className="text-muted-foreground py-6 text-center text-sm">Todavía no hay evoluciones registradas.</p>}
              <ol className="relative ml-2 border-l pl-5">
                {records.map((r) => {
                  const pro = data.professionals.find((p) => p.id === r.professional_id);
                  return (
                    <li key={r.id} className="mb-5">
                      <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full" style={{ background: pro?.color ?? "var(--primary)" }} />
                      <div className="text-muted-foreground text-xs">{formatDateLong(r.date)} · {proName(pro)}</div>
                      <div className="font-medium">{r.reason}</div>
                      <p className="mt-1 text-sm whitespace-pre-line">{r.evolution}</p>
                      {r.indications && <p className="bg-muted mt-2 rounded-md px-3 py-2 text-sm"><span className="font-medium">Indicaciones: </span>{r.indications}</p>}
                    </li>
                  );
                })}
              </ol>
            </TabsContent>
            <TabsContent value="turnos" className="grid gap-2">
              {appts.map((a) => {
                const sv = data.services.find((s) => s.id === a.service_id);
                const pro = data.professionals.find((p) => p.id === a.professional_id);
                return (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <div>
                      <div className="font-medium">{formatDateShort(a.date)} · {a.start_time} hs</div>
                      <div className="text-muted-foreground">{sv?.name} — {proName(pro)}</div>
                    </div>
                    <div className="flex gap-1.5"><StatusBadge status={a.status} /><PaymentBadge status={a.payment_status} /></div>
                  </div>
                );
              })}
            </TabsContent>
          </Tabs>
        </div>
        {canEditPatient && <PatientFormDialog open={editing} onOpenChange={setEditing} patient={patient} />}
      </SheetContent>
    </Sheet>
  );
}

function EvolutionForm({ patientId, appointment, authorProfessionalId, onFinished }: { patientId: string; appointment: Appointment | null; authorProfessionalId: string; onFinished: () => void }) {
  const { data, upsert } = useStore();
  const service = appointment ? data.services.find((s) => s.id === appointment.service_id) : null;
  const [reason, setReason] = React.useState(service?.name ?? "");
  const [evolution, setEvolution] = React.useState("");
  const [indications, setIndications] = React.useState("");

  async function saveRecord(finish: boolean) {
    if (!evolution.trim()) return toast.error("Escribí la evolución / notas clínicas.");
    const rec: ClinicalRecord = {
      id: newId(),
      patient_id: patientId,
      professional_id: authorProfessionalId,
      appointment_id: appointment?.id ?? null,
      date: appointment?.date ?? todayISO(),
      reason: reason.trim() || "Consulta",
      evolution: evolution.trim(),
      indications: indications.trim(),
      created_at: new Date().toISOString(),
    };
    try {
      await upsert("clinical_records", rec);
      if (finish && appointment) await upsert("appointments", { ...appointment, status: "atendido" });
      toast.success(finish ? "Evolución guardada. Atención finalizada." : "Evolución guardada.");
      setEvolution("");
      setIndications("");
      if (finish) onFinished();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
            <div className="border-primary/30 bg-accent/40 grid gap-3 rounded-xl border p-4">
              <div className="flex items-center gap-2 font-medium"><ClipboardPlus className="size-4" />Nueva evolución {appointment && <span className="text-muted-foreground text-sm font-normal">· turno {appointment.start_time} hs</span>}</div>
              <div className="grid gap-2"><Label>Motivo de consulta / Sesión realizada</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} /></div>
              <div className="grid gap-2"><Label>Evolución / Notas clínicas / Parámetros del tratamiento</Label><Textarea rows={4} value={evolution} onChange={(e) => setEvolution(e.target.value)} placeholder="Ej: zona, fluencia y pulso en láser; evolución terapéutica; diagnóstico…" /></div>
              <div className="grid gap-2"><Label>Indicaciones</Label><Textarea value={indications} onChange={(e) => setIndications(e.target.value)} /></div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => saveRecord(false)}>Guardar evolución</Button>
                {appointment && appointment.status !== "atendido" && <Button onClick={() => saveRecord(true)}><CheckCircle2 />Guardar y finalizar atención</Button>}
              </div>
            </div>
  );
}
