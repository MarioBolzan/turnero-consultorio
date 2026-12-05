"use client";
import * as React from "react";
import { AlertTriangle, Ban, CalendarClock, MessageCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { newCode, newId, useStore } from "@/lib/store";
import type { Appointment, AppointmentSource, AppointmentStatus, PaymentMethod, PaymentStatus } from "@/lib/types";
import { busyFromData, computeSlots, hasConflict, isWithinSchedule } from "@/lib/availability";
import { fromMinutes, todayISO, toMinutes, formatDateLong } from "@/lib/time";
import { PAYMENT, PAYMENT_METHOD, STATUS, STATUS_ORDER, money, proName } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PatientPicker } from "./patient-picker";
import { useAppointmentActions } from "./appointment-actions";
import { cn } from "@/lib/utils";

export interface AppointmentDefaults {
  date?: string;
  professional_id?: string;
  start_time?: string;
}

export function AppointmentDialog({
  open,
  onOpenChange,
  appointment,
  defaults,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  appointment: Appointment | null;
  defaults?: AppointmentDefaults;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <AppointmentForm appointment={appointment} defaults={defaults} onOpenChange={onOpenChange} />
      </DialogContent>
    </Dialog>
  );
}

function AppointmentForm({ appointment, defaults, onOpenChange }: { appointment: Appointment | null; defaults?: AppointmentDefaults; onOpenChange: (v: boolean) => void }) {
  const { data, upsert } = useStore();
  const { reminderLink } = useAppointmentActions();
  const isNew = !appointment;
  const a0 = appointment;
  const initialPro = a0?.professional_id ?? defaults?.professional_id ?? data.professionals.find((p) => p.active)?.id ?? "";
  const [patientId, setPatientId] = React.useState<string | null>(a0?.patient_id ?? null);
  const [proId, setProId] = React.useState<string>(initialPro);
  const [serviceId, setServiceId] = React.useState<string>(a0?.service_id ?? data.professionals.find((p) => p.id === initialPro)?.service_ids[0] ?? "");
  const [date, setDate] = React.useState(a0?.date ?? defaults?.date ?? todayISO());
  const [start, setStart] = React.useState(a0?.start_time ?? defaults?.start_time ?? "");
  const [status, setStatus] = React.useState<AppointmentStatus>(a0?.status ?? "confirmado");
  const [payStatus, setPayStatus] = React.useState<PaymentStatus>(a0?.payment_status ?? "pendiente");
  const [payMethod, setPayMethod] = React.useState<PaymentMethod | "none">(a0?.payment_method ?? "none");
  const [amount, setAmount] = React.useState(a0?.amount ?? 0);
  const [source, setSource] = React.useState<AppointmentSource>(a0?.source ?? "telefono");
  const [notes, setNotes] = React.useState(a0?.notes ?? "");

  const pro = data.professionals.find((p) => p.id === proId);
  const service = data.services.find((s) => s.id === serviceId);
  const proServices = data.services.filter((s) => pro?.service_ids.includes(s.id));
  const end = service && start ? fromMinutes(toMinutes(start) + service.duration_min) : "";

  const busy = React.useMemo(() => (proId ? busyFromData(data.appointments, data.blocks, proId, date, date, appointment?.id) : []), [data.appointments, data.blocks, proId, date, appointment?.id]);
  const slots = React.useMemo(
    () => (service && proId ? computeSlots({ schedules: data.schedules, busy, professionalId: proId, date, durationMin: service.duration_min, stepMin: data.settings.slot_step_min, leadMin: -24 * 60 }) : []),
    [service, proId, data.schedules, busy, date, data.settings.slot_step_min]
  );
  const conflict = start && end && status !== "cancelado" ? hasConflict(busy, proId, date, start, end) : null;
  const outside = start && end ? !isWithinSchedule(data.schedules, proId, date, start, end) : false;

  async function save() {
    if (!patientId) return toast.error("Elegí o creá un paciente.");
    if (!pro || !service || !start) return toast.error("Completá profesional, servicio y horario.");
    if (conflict) return toast.error("El horario se superpone con otro turno o bloqueo.");
    const row: Appointment = {
      id: appointment?.id ?? newId(),
      code: appointment?.code ?? newCode(data.settings.name),
      patient_id: patientId,
      professional_id: pro.id,
      service_id: service.id,
      date,
      start_time: start,
      end_time: end,
      status,
      arrived_at: status === "en_sala" ? appointment?.arrived_at ?? fromMinutes(new Date().getHours() * 60 + new Date().getMinutes()) : appointment?.arrived_at ?? null,
      payment_status: payStatus,
      payment_method: payMethod === "none" ? null : payMethod,
      amount: payStatus === "pendiente" ? 0 : amount || (payStatus === "abonado" ? service.price : 0),
      source,
      notes: notes.trim() || null,
      created_at: appointment?.created_at ?? new Date().toISOString(),
    };
    try {
      await upsert("appointments", row);
      toast.success(isNew ? `Turno agendado (${row.code})` : appointment && (appointment.date !== date || appointment.start_time !== start) ? "Turno reprogramado" : "Turno actualizado");
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function cancel() {
    if (!appointment) return;
    await upsert("appointments", { ...appointment, status: "cancelado" });
    toast.success("Turno cancelado. El horario quedó liberado.");
    onOpenChange(false);
  }

  return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CalendarClock className="size-5" />{isNew ? "Agendar turno" : `Turno ${appointment?.code}`}</DialogTitle>
          <DialogDescription>{isNew ? "Carga manual (telefónica o presencial)." : "Editá, reprogramá, cobrá o cancelá el turno."}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Paciente</Label>
            <PatientPicker value={patientId} onChange={setPatientId} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Profesional</Label>
              <Select value={proId} onValueChange={(v) => { setProId(v); const p = data.professionals.find((x) => x.id === v); if (p && !p.service_ids.includes(serviceId)) setServiceId(p.service_ids[0] ?? ""); setStart(""); }}>
                <SelectTrigger><SelectValue placeholder="Elegir" /></SelectTrigger>
                <SelectContent>{data.professionals.filter((p) => p.active || p.id === proId).map((p) => <SelectItem key={p.id} value={p.id}>{proName(p)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Servicio</Label>
              <Select value={serviceId} onValueChange={(v) => { setServiceId(v); setStart(""); }}>
                <SelectTrigger><SelectValue placeholder="Elegir" /></SelectTrigger>
                <SelectContent>{proServices.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} · {s.duration_min}′</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Fecha</Label>
              <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setStart(""); }} />
            </div>
            <div className="grid gap-2">
              <Label>Hora de inicio {end && <span className="text-muted-foreground font-normal">(termina {end})</span>}</Label>
              <Input type="time" step={300} value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
          </div>
          {service && (
            <div className="grid gap-2">
              <Label className="text-muted-foreground text-xs">Horarios libres {formatDateLong(date)} ({slots.length})</Label>
              {slots.length ? (
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {slots.map((t) => (
                    <button key={t} type="button" onClick={() => setStart(t)} className={cn("cursor-pointer rounded-md border px-2 py-1 text-xs tabular-nums", t === start ? "bg-primary text-primary-foreground border-primary" : "hover:border-primary")}>{t}</button>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-xs">Sin horarios libres según la agenda. Podés cargar un sobreturno manual si no se superpone.</p>
              )}
            </div>
          )}
          {conflict && <p className="flex items-center gap-2 text-sm text-red-600"><AlertTriangle className="size-4" />Se superpone con {conflict.kind === "block" ? "un bloqueo de agenda" : "otro turno"}.</p>}
          {!conflict && outside && start && <p className="flex items-center gap-2 text-sm text-amber-700"><AlertTriangle className="size-4" />Fuera del horario habitual del profesional (sobreturno).</p>}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label>Estado</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as AppointmentStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS_ORDER.map((s) => <SelectItem key={s} value={s}>{STATUS[s].label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Pago</Label>
              <Select value={payStatus} onValueChange={(v) => { setPayStatus(v as PaymentStatus); if (v === "abonado" && service && !amount) setAmount(service.price); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(PAYMENT) as PaymentStatus[]).map((s) => <SelectItem key={s} value={s}>{PAYMENT[s].label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Método</Label>
              <Select value={payMethod} onValueChange={(v) => setPayMethod(v as PaymentMethod | "none")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {(Object.keys(PAYMENT_METHOD) as PaymentMethod[]).map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD[m]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Monto cobrado {service && <span className="text-muted-foreground font-normal">(lista {money(service.price)})</span>}</Label>
              <Input type="number" min={0} value={amount} disabled={payStatus === "pendiente"} onChange={(e) => setAmount(Number(e.target.value))} />
            </div>
            <div className="grid gap-2">
              <Label>Origen</Label>
              <Select value={source} onValueChange={(v) => setSource(v as AppointmentSource)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="telefono">Telefónico</SelectItem>
                  <SelectItem value="presencial">Presencial</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Notas internas</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          <div className="flex gap-2">
            {appointment && appointment.status !== "cancelado" && (
              <Button variant="outline" className="text-red-600 hover:text-red-700" onClick={cancel}><Ban />Cancelar turno</Button>
            )}
            {appointment && (
              <Button asChild variant="outline"><a href={reminderLink(appointment)} target="_blank" rel="noreferrer"><MessageCircle />Recordatorio</a></Button>
            )}
          </div>
          <Button onClick={save}><Save />{isNew ? "Agendar" : "Guardar cambios"}</Button>
        </DialogFooter>
      </>
  );
}
